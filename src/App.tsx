import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { AdminSubscriptionsView } from './components/rws/AdminSubscriptionsView';
import {
  AgencyPortalView,
  type AgencySetupInput,
  type PublishCarInput,
} from './components/rws/AgencyPortalView';
import { CarDetailModal } from './components/rws/CarDetailModal';
import { ErrorBoundary } from './components/rws/ErrorBoundary';
import { MarketplaceGrid } from './components/rws/MarketplaceGrid';
import { PaymentPageView } from './components/rws/PaymentPageView';
import { RwsHeader } from './components/rws/RwsHeader';
import {
  FALLBACK_CAR_IMAGE,
  RWS_I18N,
  SEED_CARS,
  SEED_REVIEWS,
  type RwsAgency,
  type RwsAgencyPublicStatus,
  type RwsCar,
  type RwsLang,
  type RwsReview,
  type RwsUser,
  type RwsView,
  type SubscriptionStatus,
} from './data/rwsData';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './lib/firebase';
import {
  extractFirebaseErrorCode,
  formatFirebaseLoginError,
  shouldFallbackToRedirect,
} from './utils/loginAuthLogic';
import {
  computePremiumEndsAtMs,
  computeTrialEndsAtMs,
  evaluateAgencySubscription,
  filterMarketplaceVisibleCars,
  filterRwsCars,
  getRwsDirection,
  isSubscriptionAdminEmail,
  mergeMarketplaceCars,
  sanitizeAgencySetupPayload,
  sanitizeCarPublishPayload,
  type AdminActivationDays,
  type RwsFilterState,
} from './utils/rwsLogic';

const LANG_STORAGE_KEY = 'rws_lang_v2';
const DEMO_STORAGE_KEY = 'rws_demo_state_v2';
const REMOTE_CARS_CACHE_KEY = 'rws_remote_cars_cache_v2';

interface DemoSandboxState {
  demoUser: RwsUser | null;
  demoAgency: RwsAgency | null;
  demoCars: RwsCar[];
  demoReviews: RwsReview[];
  simulateExpired: boolean;
}

const DEFAULT_DEMO_STATE: DemoSandboxState = {
  demoUser: null,
  demoAgency: null,
  demoCars: [],
  demoReviews: [],
  simulateExpired: false,
};

const DEFAULT_FILTERS: RwsFilterState = {
  search: '',
  city: 'all',
  maxPrice: 10000,
  transmission: 'all',
};

function loadInitialLang(): RwsLang {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'ar' || saved === 'fr' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage read failures
  }
  return 'fr';
}

function loadDemoState(): DemoSandboxState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return DEFAULT_DEMO_STATE;
    const parsed = JSON.parse(raw) as Partial<DemoSandboxState>;
    return {
      demoUser: parsed.demoUser ?? null,
      demoAgency: parsed.demoAgency ?? null,
      demoCars: Array.isArray(parsed.demoCars) ? parsed.demoCars : [],
      demoReviews: Array.isArray(parsed.demoReviews) ? parsed.demoReviews : [],
      simulateExpired: Boolean(parsed.simulateExpired),
    };
  } catch {
    return DEFAULT_DEMO_STATE;
  }
}

function persistDemoState(state: DemoSandboxState) {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    try {
      const compact: DemoSandboxState = {
        ...state,
        demoReviews: state.demoReviews.slice(0, 20),
      };
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore quota issues
    }
  }
}

function loadCachedRemoteCars(): RwsCar[] {
  try {
    const raw = localStorage.getItem(REMOTE_CARS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RwsCar[]) : [];
  } catch {
    return [];
  }
}

function persistCachedRemoteCars(cars: RwsCar[]) {
  try {
    localStorage.setItem(REMOTE_CARS_CACHE_KEY, JSON.stringify(cars.slice(0, 30)));
  } catch {
    // Ignore quota issues
  }
}

function parseSubscriptionStatus(value: unknown): SubscriptionStatus {
  if (value === 'active_premium' || value === 'expired' || value === 'trial') {
    return value;
  }
  return 'trial';
}

function mapAgencyDoc(docId: string, d: Record<string, unknown>): RwsAgency {
  const trialStartMs =
    typeof (d.trialStartAt as { toMillis?: () => number } | undefined)?.toMillis ===
    'function'
      ? (d.trialStartAt as { toMillis: () => number }).toMillis()
      : Date.now();
  const trialEndsAtMs =
    typeof (d.trialEndsAt as { toMillis?: () => number } | undefined)?.toMillis ===
    'function'
      ? (d.trialEndsAt as { toMillis: () => number }).toMillis()
      : computeTrialEndsAtMs(trialStartMs);
  const premiumEndsAtMs =
    typeof (d.premiumEndsAt as { toMillis?: () => number } | undefined)?.toMillis ===
    'function'
      ? (d.premiumEndsAt as { toMillis: () => number }).toMillis()
      : null;

  return {
    ownerId: String(d.ownerId || docId),
    ownerEmail: d.ownerEmail ? String(d.ownerEmail) : undefined,
    ownerName: String(d.ownerName || ''),
    agencyName: String(d.agencyName || ''),
    city: String(d.city || 'Casablanca'),
    whatsapp: String(d.whatsapp || ''),
    address: String(d.address || ''),
    trustPhoto: d.trustPhoto ? String(d.trustPhoto) : undefined,
    trialStartMs,
    trialEndsAtMs,
    subscriptionStatus: parseSubscriptionStatus(d.subscriptionStatus),
    premiumEndsAtMs,
    isPremium: Boolean(d.isPremium),
  };
}

function RwsMarketplaceApp() {
  const [lang, setLang] = useState<RwsLang>(loadInitialLang);
  const [view, setView] = useState<RwsView>('marketplace');
  const [filters, setFilters] = useState<RwsFilterState>(DEFAULT_FILTERS);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [demoState, setDemoState] = useState<DemoSandboxState>(loadDemoState);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<RwsUser | null>(null);
  const [remoteAgency, setRemoteAgency] = useState<RwsAgency | null>(null);
  const [agencyStatusMap, setAgencyStatusMap] = useState<
    Record<string, RwsAgencyPublicStatus>
  >({});

  // Admin state (strictly for Rayaneerraqui3@gmail.com)
  const [adminAgencies, setAdminAgencies] = useState<RwsAgency[]>([]);
  const [loadingAdminAgencies, setLoadingAdminAgencies] = useState(false);
  const [activatingKey, setActivatingKey] = useState<string | null>(null);

  const [remoteCars, setRemoteCars] = useState<RwsCar[]>(loadCachedRemoteCars);
  const [optimisticCars, setOptimisticCars] = useState<RwsCar[]>([]);
  const [remoteReviews, setRemoteReviews] = useState<RwsReview[]>([]);

  const [selectedCarId, setSelectedCarId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'none' | 'expired' | 'reminder'>(
    () => {
      try {
        const param = new URLSearchParams(window.location.search).get('preview');
        if (param === 'expired') return 'expired';
        if (param === 'reminder') return 'reminder';
        return 'none';
      } catch {
        return 'none';
      }
    }
  );

  const t = RWS_I18N[lang];

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  // Periodic 60s clock refresh so expiry locks & remaining days update automatically in real time
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = getRwsDirection(lang);
    document.title = t.docTitle;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage write issues
    }
  }, [lang, t.docTitle]);

  useEffect(() => {
    persistDemoState(demoState);
  }, [demoState]);

  // Firebase Auth listener + pending redirect completion
  useEffect(() => {
    void getRedirectResult(auth).catch((err) => {
      console.error('Google redirect completion error:', err);
    });

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        const email = fbUser.email || '';
        setFirebaseUser({
          uid: fbUser.uid,
          displayName: fbUser.displayName || email || 'Agence',
          email,
          isDemo: false,
        });
      } else {
        setFirebaseUser(null);
        setRemoteAgency(null);
        setAdminAgencies([]);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Mandatory first-visit redirect: unauthenticated visitors must sign in with Google on /login.html
  useEffect(() => {
    if (previewMode !== 'none') return;
    if (authReady && !firebaseUser) {
      const nextPath = `${window.location.pathname}${window.location.search}`;
      const loginUrl =
        nextPath && nextPath !== '/'
          ? `/login.html?next=${encodeURIComponent(nextPath)}`
          : '/login.html';
      window.location.replace(loginUrl);
    }
  }, [authReady, firebaseUser, previewMode]);

  const isAdmin = useMemo(
    () =>
      Boolean(
        firebaseUser &&
          !firebaseUser.isDemo &&
          isSubscriptionAdminEmail(firebaseUser.email)
      ),
    [firebaseUser]
  );

  // Guard: if user is no longer admin and view is 'admin', return to marketplace
  useEffect(() => {
    if (authReady && view === 'admin' && !isAdmin) {
      setView('marketplace');
    }
  }, [authReady, view, isAdmin]);

  const firebaseUid = firebaseUser?.uid;

  // Firestore listeners (cars, reviews, and non-PII agencyStatus) — attached ONLY when authenticated
  useEffect(() => {
    if (!authReady || !firebaseUid) return;

    void testFirestoreConnection();

    const carsQuery = query(
      collection(db, 'cars'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsubCars = onSnapshot(
      carsQuery,
      (snapshot) => {
        const list: RwsCar[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            model: String(d.model || ''),
            price: Number(d.price || 0),
            city: String(d.city || 'Casablanca'),
            transmission:
              d.transmission === 'Automatique' ? 'Automatique' : 'Manuelle',
            fuel:
              d.fuel === 'Essence' || d.fuel === 'Hybride' ? d.fuel : 'Diesel',
            photo: String(d.photo || FALLBACK_CAR_IMAGE),
            agencyName: String(d.agencyName || ''),
            agencyPhoto: d.agencyPhoto ? String(d.agencyPhoto) : undefined,
            neighborhood: d.neighborhood ? String(d.neighborhood) : undefined,
            depositMad:
              typeof d.depositMad === 'number'
                ? Number(d.depositMad)
                : undefined,
            airportDelivery:
              typeof d.airportDelivery === 'boolean'
                ? d.airportDelivery
                : undefined,
            whatsapp: String(d.whatsapp || ''),
            ownerId: String(d.ownerId || ''),
            rating: Number(d.rating || 5.0),
            createdAtMs: d.createdAt?.toMillis
              ? d.createdAt.toMillis()
              : Date.now(),
          };
        });
        setRemoteCars(list);
        persistCachedRemoteCars(list);
        const syncedIds = new Set(list.map((c) => c.id));
        setOptimisticCars((prev) => prev.filter((c) => !syncedIds.has(c.id)));
      },
      (err) => {
        console.error('Firestore cars listener error:', err);
      }
    );

    const reviewsQuery = query(
      collection(db, 'reviews'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsubReviews = onSnapshot(
      reviewsQuery,
      (snapshot) => {
        const list: RwsReview[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            carId: String(d.carId || ''),
            authorId: d.authorId ? String(d.authorId) : undefined,
            author: String(d.author || ''),
            rating: Number(d.rating || 5),
            text: String(d.text || ''),
            createdAtMs: d.createdAt?.toMillis
              ? d.createdAt.toMillis()
              : Date.now(),
          };
        });
        setRemoteReviews(list);
      },
      (err) => {
        console.error('Firestore reviews listener error:', err);
      }
    );

    const statusQuery = query(collection(db, 'agencyStatus'), limit(100));
    const unsubStatus = onSnapshot(
      statusQuery,
      (snapshot) => {
        const map: Record<string, RwsAgencyPublicStatus> = {};
        for (const docSnap of snapshot.docs) {
          const d = docSnap.data();
          const trialEndsAtMs = d.trialEndsAt?.toMillis
            ? d.trialEndsAt.toMillis()
            : 0;
          const premiumEndsAtMs = d.premiumEndsAt?.toMillis
            ? d.premiumEndsAt.toMillis()
            : null;
          map[docSnap.id] = {
            ownerId: String(d.ownerId || docSnap.id),
            subscriptionStatus: parseSubscriptionStatus(d.subscriptionStatus),
            trialEndsAtMs,
            premiumEndsAtMs,
          };
        }
        setAgencyStatusMap(map);
      },
      (err) => {
        console.error('Firestore agencyStatus listener error:', err);
      }
    );

    return () => {
      unsubCars();
      unsubReviews();
      unsubStatus();
    };
  }, [authReady, firebaseUid]);

  // Private Agency real-time listener (auto-unlocks the instant Admin clicks "Activer Premium (+30 jours)")
  useEffect(() => {
    if (!authReady || !firebaseUid) {
      setRemoteAgency(null);
      return;
    }

    const agencyRef = doc(db, 'agencies', firebaseUid);
    const unsub = onSnapshot(
      agencyRef,
      (snap) => {
        if (!snap.exists()) {
          setRemoteAgency(null);
          return;
        }
        setRemoteAgency(
          mapAgencyDoc(snap.id, snap.data() as Record<string, unknown>)
        );
      },
      (err) => {
        console.error('Agency listener error:', err);
      }
    );

    return () => unsub();
  }, [authReady, firebaseUid]);

  // Private Admin real-time listener (STRICTLY gated to rayaneerraqui3@gmail.com)
  useEffect(() => {
    if (!authReady || !isAdmin) {
      setAdminAgencies([]);
      setLoadingAdminAgencies(false);
      return;
    }

    setLoadingAdminAgencies(true);
    const agenciesQuery = query(
      collection(db, 'agencies'),
      orderBy('trialStartAt', 'desc'),
      limit(100)
    );
    const unsub = onSnapshot(
      agenciesQuery,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) =>
          mapAgencyDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
        );
        setAdminAgencies(list);
        setLoadingAdminAgencies(false);
      },
      (err) => {
        setLoadingAdminAgencies(false);
        handleFirestoreError(err, OperationType.LIST, 'agencies');
      }
    );

    return () => unsub();
  }, [authReady, isAdmin]);

  const activeUser = firebaseUser ?? demoState.demoUser;

  const activeAgency = useMemo<RwsAgency | null>(() => {
    if (firebaseUser) return remoteAgency;
    return demoState.demoAgency;
  }, [firebaseUser, remoteAgency, demoState.demoAgency]);

  // Merge live public status map with demo agency status so Demo auto-expiry also updates marketplace visibility
  const combinedAgencyStatusMap = useMemo(() => {
    const map: Record<string, RwsAgencyPublicStatus> = { ...agencyStatusMap };
    if (demoState.demoAgency) {
      map[demoState.demoAgency.ownerId] = {
        ownerId: demoState.demoAgency.ownerId,
        subscriptionStatus: demoState.simulateExpired
          ? 'expired'
          : demoState.demoAgency.subscriptionStatus,
        trialEndsAtMs: demoState.demoAgency.trialEndsAtMs,
        premiumEndsAtMs: demoState.demoAgency.premiumEndsAtMs,
      };
    }
    return map;
  }, [agencyStatusMap, demoState.demoAgency, demoState.simulateExpired]);

  const allCars = useMemo(
    () =>
      mergeMarketplaceCars(
        [optimisticCars, remoteCars, demoState.demoCars],
        SEED_CARS
      ),
    [optimisticCars, remoteCars, demoState.demoCars]
  );

  // Only cars belonging to agencies with active trial or active Premium appear in "Voitures à louer"
  const visibleMarketplaceCars = useMemo(
    () =>
      filterMarketplaceVisibleCars(
        allCars,
        combinedAgencyStatusMap,
        nowMs,
        demoState.demoUser && demoState.simulateExpired
          ? demoState.demoUser.uid
          : null
      ),
    [
      allCars,
      combinedAgencyStatusMap,
      nowMs,
      demoState.demoUser,
      demoState.simulateExpired,
    ]
  );

  const filteredCars = useMemo(
    () => filterRwsCars(visibleMarketplaceCars, filters),
    [visibleMarketplaceCars, filters]
  );

  const allReviews = useMemo(() => {
    const seen = new Set<string>();
    const combined: RwsReview[] = [];
    for (const rev of [
      ...remoteReviews,
      ...demoState.demoReviews,
      ...SEED_REVIEWS,
    ]) {
      if (!seen.has(rev.id)) {
        seen.add(rev.id);
        combined.push(rev);
      }
    }
    return combined;
  }, [remoteReviews, demoState.demoReviews]);

  const agencyCars = useMemo(() => {
    if (!activeUser) return [];
    return allCars.filter((c) => c.ownerId === activeUser.uid);
  }, [allCars, activeUser]);

  const selectedCar = useMemo(
    () => visibleMarketplaceCars.find((c) => c.id === selectedCarId) ?? null,
    [visibleMarketplaceCars, selectedCarId]
  );

  const handleGoogleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setDemoState((prev) => ({ ...prev, demoUser: null }));
      showToast(t.signInSuccess);
    } catch (error) {
      const code = extractFirebaseErrorCode(error);
      if (shouldFallbackToRedirect(code)) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectError) {
          const diag = formatFirebaseLoginError(redirectError, {
            hostname: window.location.hostname,
          });
          showToast(diag.title);
          return;
        }
      }
      const diag = formatFirebaseLoginError(error, {
        hostname: window.location.hostname,
      });
      showToast(diag.title);
    }
  };

  const handleDemoSignIn = () => {
    const demoUser: RwsUser = {
      uid: 'demo-agency-user',
      displayName: 'Agence Demo',
      email: 'demo@rwscars.ma',
      isDemo: true,
    };
    setDemoState((prev) => {
      const next = { ...prev, demoUser };
      persistDemoState(next);
      return next;
    });
    showToast(t.demoSignedInToast);
  };

  const handleSignOut = async () => {
    try {
      if (firebaseUser) {
        await signOut(auth);
      }
    } catch (err) {
      console.error('Sign out error:', err);
    }
    setDemoState((prev) => {
      const next = { ...prev, demoUser: null };
      persistDemoState(next);
      return next;
    });
    if (view === 'admin') {
      setView('marketplace');
    }
    window.location.replace('/login.html');
  };

  const handleSaveAgencySetup = async (input: AgencySetupInput) => {
    if (!activeUser) return;

    const now = Date.now();
    const trialEndsAtMs = computeTrialEndsAtMs(now);
    const sanitized = sanitizeAgencySetupPayload(
      activeUser.uid,
      input,
      activeUser.email
    );

    if (activeUser.isDemo) {
      const nextAgency: RwsAgency = {
        ...sanitized,
        trialStartMs: now,
        trialEndsAtMs,
        subscriptionStatus: 'trial',
        premiumEndsAtMs: null,
        isPremium: false,
      };
      setDemoState((prev) => {
        const next: DemoSandboxState = {
          ...prev,
          demoAgency: nextAgency,
          simulateExpired: false,
        };
        persistDemoState(next);
        return next;
      });
      setNowMs(now);
      showToast(t.agencyActivatedToast);
      return;
    }

    try {
      const batch = writeBatch(db);
      const trialEndsTimestamp = Timestamp.fromMillis(trialEndsAtMs);

      batch.set(doc(db, 'agencies', activeUser.uid), {
        ...sanitized,
        trialStartAt: serverTimestamp(),
        trialEndsAt: trialEndsTimestamp,
        subscriptionStatus: 'trial',
        premiumEndsAt: null,
        isPremium: false,
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'agencyStatus', activeUser.uid), {
        ownerId: activeUser.uid,
        subscriptionStatus: 'trial',
        trialEndsAt: trialEndsTimestamp,
        premiumEndsAt: null,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setNowMs(Date.now());
      showToast(t.agencyActivatedToast);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `agencies/${activeUser.uid}`
      );
    }
  };

  // Admin 1-Click Activation (+30 / +90 / +365 days): updates Firestore in real time
  const handleAdminActivateSubscription = async (
    agency: RwsAgency,
    days: AdminActivationDays
  ) => {
    if (!isAdmin) return;
    setActivatingKey(`${agency.ownerId}:${days}`);
    try {
      const now = Date.now();
      const existingActiveEnd =
        agency.subscriptionStatus === 'active_premium' &&
        agency.premiumEndsAtMs &&
        agency.premiumEndsAtMs > now
          ? agency.premiumEndsAtMs
          : null;
      const premiumEndsAtMs = computePremiumEndsAtMs(now, days, existingActiveEnd);
      const premiumEndsTimestamp = Timestamp.fromMillis(premiumEndsAtMs);
      const trialEndsTimestamp = Timestamp.fromMillis(agency.trialEndsAtMs);

      const batch = writeBatch(db);
      batch.update(doc(db, 'agencies', agency.ownerId), {
        subscriptionStatus: 'active_premium',
        premiumEndsAt: premiumEndsTimestamp,
        isPremium: true,
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'agencyStatus', agency.ownerId), {
        ownerId: agency.ownerId,
        subscriptionStatus: 'active_premium',
        trialEndsAt: trialEndsTimestamp,
        premiumEndsAt: premiumEndsTimestamp,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setNowMs(now);
      showToast(t.adminActivatedToast(agency.agencyName, days));
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `agencies/${agency.ownerId}`
      );
    } finally {
      setActivatingKey(null);
    }
  };

  const handlePublishCar = async (input: PublishCarInput): Promise<boolean> => {
    if (!activeUser || !activeAgency) {
      showToast(t.registerAgencyFirstToast);
      return false;
    }

    const evaluation = evaluateAgencySubscription(
      activeAgency,
      Date.now(),
      Boolean(activeUser.isDemo && demoState.simulateExpired)
    );
    if (!evaluation.canPublishCars) {
      showToast(t.publishingLockedToast);
      setView('payment');
      return false;
    }

    const sanitized = sanitizeCarPublishPayload(
      activeUser.uid,
      activeAgency,
      input
    );

    if (activeUser.isDemo) {
      const newCar: RwsCar = {
        id: `demo-car-${Date.now()}`,
        ...sanitized,
        createdAtMs: Date.now(),
      };
      setDemoState((prev) => {
        const next: DemoSandboxState = {
          ...prev,
          demoCars: [newCar, ...prev.demoCars],
        };
        persistDemoState(next);
        return next;
      });
      setFilters(DEFAULT_FILTERS);
      showToast(t.carPublishedToast);
      return true;
    }

    try {
      const docRef = await addDoc(collection(db, 'cars'), {
        ...sanitized,
        createdAt: serverTimestamp(),
      });
      const publishedCar: RwsCar = {
        id: docRef.id,
        ...sanitized,
        createdAtMs: Date.now(),
      };
      setOptimisticCars((prev) => {
        const next = [publishedCar, ...prev.filter((c) => c.id !== docRef.id)];
        persistCachedRemoteCars(
          mergeMarketplaceCars([next, remoteCars], [])
        );
        return next;
      });
      setFilters(DEFAULT_FILTERS);
      showToast(t.carPublishedToast);
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'cars');
    }
  };

  const handleDeleteCar = async (carId: string) => {
    if (activeAgency) {
      const evaluation = evaluateAgencySubscription(
        activeAgency,
        Date.now(),
        Boolean(activeUser?.isDemo && demoState.simulateExpired)
      );
      if (!evaluation.canPublishCars) {
        showToast(t.publishingLockedToast);
        return;
      }
    }

    if (carId.startsWith('demo-car-') || activeUser?.isDemo) {
      setDemoState((prev) => {
        const next: DemoSandboxState = {
          ...prev,
          demoCars: prev.demoCars.filter((c) => c.id !== carId),
        };
        persistDemoState(next);
        return next;
      });
      showToast(t.carDeletedToast);
      return;
    }

    try {
      await deleteDoc(doc(db, 'cars', carId));
      setOptimisticCars((prev) => prev.filter((c) => c.id !== carId));
      setRemoteCars((prev) => {
        const next = prev.filter((c) => c.id !== carId);
        persistCachedRemoteCars(next);
        return next;
      });
      showToast(t.carDeletedToast);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `cars/${carId}`);
    }
  };

  const handlePostReview = async (input: {
    carId: string;
    author: string;
    rating: number;
    text: string;
  }): Promise<boolean> => {
    const isRealCarInFirestore =
      !input.carId.startsWith('seed-') && !input.carId.startsWith('demo-car-');

    if (activeUser && !activeUser.isDemo && isRealCarInFirestore) {
      try {
        await addDoc(collection(db, 'reviews'), {
          carId: input.carId,
          authorId: activeUser.uid,
          author: input.author,
          rating: input.rating,
          text: input.text,
          createdAt: serverTimestamp(),
        });
        showToast(t.reviewPostedToast);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'reviews');
      }
    }

    const localReview: RwsReview = {
      id: `demo-rev-${Date.now()}`,
      carId: input.carId,
      authorId: activeUser?.uid,
      author: input.author,
      rating: input.rating,
      text: input.text,
      createdAtMs: Date.now(),
    };
    setDemoState((prev) => ({
      ...prev,
      demoReviews: [localReview, ...prev.demoReviews],
    }));
    showToast(t.reviewPostedToast);
    return true;
  };

  // Interactive Paywall / Reminder Preview (?preview=expired | ?preview=reminder or Admin preview button)
  if (previewMode !== 'none') {
    const previewNow = Date.now();
    const isExpiredPreview = previewMode === 'expired';
    const previewDemoUser: RwsUser = {
      uid: 'demo-agency-expired-001',
      displayName: 'Karim El Amrani',
      email: 'contact@atlasprestigecar.ma',
      isDemo: true,
    };
    const previewDemoAgency: RwsAgency = {
      ownerId: 'demo-agency-expired-001',
      ownerEmail: 'contact@atlasprestigecar.ma',
      ownerName: 'Karim El Amrani',
      agencyName: 'Atlas Prestige Car',
      city: 'Souira Kedima',
      whatsapp: '212661234567',
      address: 'Avenue de la Plage, N° 14',
      trialStartMs: previewNow - (isExpiredPreview ? 21 : 18) * 24 * 60 * 60 * 1000,
      trialEndsAtMs: previewNow + (isExpiredPreview ? -1 : 2) * 24 * 60 * 60 * 1000,
      subscriptionStatus: isExpiredPreview ? 'expired' : 'trial',
      premiumEndsAtMs: null,
      isPremium: false,
    };

    const exitPreview = () => {
      setPreviewMode('none');
      if (window.location.search.includes('preview=')) {
        window.history.replaceState({}, '', '/');
      }
    };

    return (
      <div
        id="expiredPaywallPreviewRoot"
        className="min-h-screen flex flex-col bg-white text-[#111111]"
      >
        <div className="bg-[#111111] text-white border-b border-neutral-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
              <span className="font-bold tracking-wider uppercase text-emerald-400">
                {isExpiredPreview
                  ? 'APERÇU TEST — MODE EXPIRÉ (JOUR 21+)'
                  : 'APERÇU TEST — RAPPEL J-2 AVANT EXPIRATION'}
              </span>
              <span className="text-neutral-300">
                {isExpiredPreview
                  ? 'Testez les 3 packs (200 / 550 / 2000 DH), le bouton Copier le RIB et WhatsApp.'
                  : 'Bannière de rappel discrète 3 jours avant expiration sans badge Premium.'}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <div
                role="group"
                aria-label="Preview mode switcher"
                className="flex items-center border border-neutral-700 rounded-sm overflow-hidden text-[11px] font-semibold"
              >
                <button
                  id="btnPreviewModeExpired"
                  type="button"
                  onClick={() => setPreviewMode('expired')}
                  className={`px-2.5 py-1 cursor-pointer ${
                    isExpiredPreview
                      ? 'bg-emerald-600 text-white'
                      : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  Expiré (Paiement)
                </button>
                <button
                  id="btnPreviewModeReminder"
                  type="button"
                  onClick={() => setPreviewMode('reminder')}
                  className={`px-2.5 py-1 cursor-pointer ${
                    !isExpiredPreview
                      ? 'bg-amber-500 text-[#111111]'
                      : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  Rappel J-2
                </button>
              </div>
              <div
                dir="ltr"
                role="group"
                aria-label="Language switcher"
                className="flex items-center border border-neutral-700 rounded-sm overflow-hidden text-[11px] font-semibold"
              >
                {(['fr', 'ar', 'en'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`px-2 py-1 uppercase cursor-pointer ${
                      lang === code
                        ? 'bg-white text-[#111111]'
                        : 'text-neutral-300 hover:text-white'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
              <button
                id="btnExitExpiredPreview"
                type="button"
                onClick={exitPreview}
                className="px-3 py-1.5 text-xs font-semibold border border-neutral-500 hover:border-white text-white rounded-sm cursor-pointer"
              >
                {firebaseUser ? 'Quitter l’aperçu' : 'Aller à la connexion'}
              </button>
            </div>
          </div>
        </div>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <AgencyPortalView
            lang={lang}
            user={previewDemoUser}
            agency={previewDemoAgency}
            agencyCars={SEED_CARS.slice(0, 2).map((c) => ({
              ...c,
              ownerId: previewDemoAgency.ownerId,
              agencyName: previewDemoAgency.agencyName,
              city: previewDemoAgency.city,
            }))}
            reviews={SEED_REVIEWS}
            nowMs={previewNow}
            simulateExpired={isExpiredPreview}
            onBackToMarket={exitPreview}
            onGoogleSignIn={() => void handleGoogleSignIn()}
            onDemoSignIn={handleDemoSignIn}
            onSaveAgencySetup={async () => {}}
            onToggleSimulateExpired={(checked) =>
              setPreviewMode(checked ? 'expired' : 'reminder')
            }
            onOpenPaymentPage={() => setPreviewMode('expired')}
            onPublishCar={async () => false}
            onDeleteCar={async () => {}}
          />
        </main>
      </div>
    );
  }

  // Block access until real Google Sign-In session is verified (unauthenticated visitors redirect to /login.html)
  if (!authReady || !firebaseUser) {
    return (
      <div
        id="authRedirectGate"
        className="studio-font-body relative min-h-screen w-full overflow-hidden bg-[#05070a] text-[#f8fafc] flex flex-col items-center justify-center gap-4 px-6 text-center"
      >
        <img
          src="/assets/aistudio/image_9fad5686.png"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-45"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,7,10,0.72)_0%,rgba(5,7,10,0.58)_50%,rgba(5,7,10,0.85)_100%)]"
        />
        <p className="relative z-10 studio-font-display text-lg font-extrabold tracking-[0.14em] uppercase text-white drop-shadow">
          RAYANE WEB STUDIO · RWS CARS
        </p>
        <p className="relative z-10 text-xs sm:text-sm text-slate-200">
          Redirection vers la connexion Google sécurisée...
        </p>
        <a
          href="/login.html"
          className="relative z-10 text-xs font-semibold text-[#93c5fd] underline underline-offset-4 hover:text-white"
        >
          Ouvrir la page de connexion Gmail &rarr;
        </a>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111111]">
      <RwsHeader
        lang={lang}
        activeView={view}
        user={activeUser}
        isAdmin={isAdmin}
        onChangeLang={setLang}
        onSelectView={(nextView) => {
          if (nextView === 'admin' && !isAdmin) return;
          setView(nextView);
        }}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onSignOut={() => void handleSignOut()}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {view === 'marketplace' && (
          <MarketplaceGrid
            lang={lang}
            cars={filteredCars}
            reviews={allReviews}
            filters={filters}
            onChangeLang={setLang}
            onFilterChange={(patch) =>
              setFilters((prev) => ({ ...prev, ...patch }))
            }
            onSelectCar={(carId) => setSelectedCarId(carId)}
            onResetFilters={() => setFilters(DEFAULT_FILTERS)}
          />
        )}

        {view === 'agency' && (
          <AgencyPortalView
            lang={lang}
            user={activeUser}
            agency={activeAgency}
            agencyCars={agencyCars}
            reviews={allReviews}
            nowMs={nowMs}
            simulateExpired={demoState.simulateExpired}
            onBackToMarket={() => setView('marketplace')}
            onGoogleSignIn={() => void handleGoogleSignIn()}
            onDemoSignIn={handleDemoSignIn}
            onSaveAgencySetup={handleSaveAgencySetup}
            onToggleSimulateExpired={(checked) =>
              setDemoState((prev) => ({ ...prev, simulateExpired: checked }))
            }
            onOpenPaymentPage={() => setView('payment')}
            onPublishCar={handlePublishCar}
            onDeleteCar={handleDeleteCar}
          />
        )}

        {view === 'payment' && (
          <PaymentPageView
            lang={lang}
            agencyId={activeAgency?.ownerId || activeUser?.uid || ''}
            initialAgencyName={activeAgency?.agencyName || ''}
            initialFullName={
              activeAgency?.ownerName || activeUser?.displayName || ''
            }
            initialPhone={activeAgency?.whatsapp || ''}
            onBack={() => setView('agency')}
          />
        )}

        {view === 'admin' && isAdmin && (
          <AdminSubscriptionsView
            lang={lang}
            currentUserEmail={firebaseUser?.email}
            agencies={adminAgencies}
            loading={loadingAdminAgencies}
            nowMs={nowMs}
            activatingKey={activatingKey}
            onActivateSubscription={handleAdminActivateSubscription}
            onPreviewExpiredPaywall={() => setPreviewMode('expired')}
          />
        )}
      </main>

      <footer className="border-t border-[#e5e5e5] bg-white py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6b7280]">
          <p className="font-bold tracking-wider uppercase text-[#111111]">
            RWS CARS MAROC
          </p>
          <p>{t.footerNote}</p>
        </div>
      </footer>

      <CarDetailModal
        lang={lang}
        car={selectedCar}
        reviews={allReviews}
        user={activeUser}
        onClose={() => setSelectedCarId(null)}
        onPostReview={handlePostReview}
      />

      {toastMessage && (
        <div
          id="toastBox"
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] bg-[#111111] text-white text-xs sm:text-sm px-4 py-2.5 rounded-sm shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RwsMarketplaceApp />
    </ErrorBoundary>
  );
}
