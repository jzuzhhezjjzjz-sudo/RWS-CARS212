import './index.css';
import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import projectFirebaseConfig from '../firebase-applet-config.json';
import {
  DEFAULT_POST_LOGIN_REDIRECT,
  firebaseConfig as customFirebaseConfig,
} from './loginFirebaseConfig';
import {
  extractFirebaseErrorCode,
  formatFirebaseLoginError,
  resolveActiveFirebaseConfig,
  sanitizePostLoginRedirect,
  shouldFallbackToRedirect,
} from './utils/loginAuthLogic';

// Staggered reveal + cursor parallax glow for RAYANE WEB STUDIO login.html
function initStudioBackdropAnimations(): void {
  const studioTitle = document.getElementById('studioTitle');
  const horizonRule = document.getElementById('horizonRule');
  const welcomeWrap = document.getElementById('welcomeWrap');
  const signInWrap = document.getElementById('signInWrap');

  window.setTimeout(() => {
    studioTitle?.classList.remove('opacity-0', 'translate-x-[132px]', 'scale-[1.025]');
    studioTitle?.classList.add('opacity-100', 'translate-x-0', 'scale-100');
  }, 250);

  window.setTimeout(() => {
    horizonRule?.classList.remove('opacity-0', 'scale-x-0');
    horizonRule?.classList.add('opacity-100', 'scale-x-100');
    welcomeWrap?.classList.remove('opacity-0', 'translate-y-3.5');
    welcomeWrap?.classList.add('opacity-100', 'translate-y-0');
  }, 950);

  window.setTimeout(() => {
    signInWrap?.classList.remove('opacity-0', 'translate-y-3.5', 'pointer-events-none');
    signInWrap?.classList.add('opacity-100', 'translate-y-0', 'pointer-events-auto');
  }, 1500);

  const cursorGlow = document.getElementById('cursorGlow');
  const counterGlow = document.getElementById('counterGlow');
  const slowLayer = document.getElementById('slowLayer');
  const midLayer = document.getElementById('midLayer');

  let targetX = 0.5;
  let targetY = 0.45;
  let curX = 0.5;
  let curY = 0.45;
  let active = false;
  let raf = 0;

  const renderGlow = () => {
    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 900;
    if (cursorGlow) {
      cursorGlow.style.transform = `translate3d(${(curX * vw).toFixed(1)}px, ${(curY * vh).toFixed(1)}px, 0) translate(-50%, -50%)`;
      cursorGlow.style.opacity = active ? '1' : '0.78';
    }
    if (counterGlow) {
      const ax = (0.5 + (0.5 - curX) * 0.26) * vw;
      const ay = (0.5 + (0.5 - curY) * 0.22) * vh;
      counterGlow.style.transform = `translate3d(${ax.toFixed(1)}px, ${ay.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
    const offsetX = (curX - 0.5) * 2;
    const offsetY = (curY - 0.45) * 2;
    if (slowLayer) {
      slowLayer.style.transform = `translate3d(${(-offsetX * 14).toFixed(1)}px, ${(-offsetY * 10).toFixed(1)}px, 0)`;
    }
    if (midLayer) {
      midLayer.style.transform = `translate3d(${(offsetX * 22).toFixed(1)}px, ${(offsetY * 16).toFixed(1)}px, 0)`;
    }
  };

  const tick = () => {
    curX += (targetX - curX) * 0.075;
    curY += (targetY - curY) * 0.075;
    renderGlow();
    if (Math.abs(targetX - curX) + Math.abs(targetY - curY) > 0.0004) {
      raf = window.requestAnimationFrame(tick);
    } else {
      raf = 0;
    }
  };

  window.addEventListener(
    'pointermove',
    (e) => {
      targetX = Math.min(1, Math.max(0, e.clientX / (window.innerWidth || 1)));
      targetY = Math.min(1, Math.max(0, e.clientY / (window.innerHeight || 1)));
      active = true;
      if (!raf) raf = window.requestAnimationFrame(tick);
    },
    { passive: true }
  );

  window.addEventListener('pointerleave', () => {
    active = false;
    targetX = 0.5;
    targetY = 0.45;
    if (!raf) raf = window.requestAnimationFrame(tick);
  });

  window.addEventListener('resize', renderGlow);
  renderGlow();
}

const btnGooglePopup = document.getElementById(
  'btnGoogleLogin'
) as HTMLButtonElement | null;
const btnGoogleRedirect = document.getElementById(
  'btnGoogleRedirectLogin'
) as HTMLButtonElement | null;
const btnGoogleLabel = document.getElementById(
  'btnGoogleLoginLabel'
) as HTMLSpanElement | null;
const statusBox = document.getElementById(
  'loginStatusBox'
) as HTMLDivElement | null;
const statusTitle = document.getElementById(
  'loginStatusTitle'
) as HTMLParagraphElement | null;
const statusMessage = document.getElementById(
  'loginStatusMessage'
) as HTMLParagraphElement | null;
const connectedCard = document.getElementById(
  'loginConnectedCard'
) as HTMLDivElement | null;
const connectedName = document.getElementById(
  'loginConnectedName'
) as HTMLParagraphElement | null;
const connectedEmail = document.getElementById(
  'loginConnectedEmail'
) as HTMLParagraphElement | null;
const btnContinueToSite = document.getElementById(
  'btnContinueToSite'
) as HTMLAnchorElement | null;
const btnSwitchAccount = document.getElementById(
  'btnSwitchAccount'
) as HTMLButtonElement | null;
const authActionsBox = document.getElementById(
  'loginAuthActions'
) as HTMLDivElement | null;

type StatusTone = 'info' | 'warning' | 'error' | 'success';

function showStatus(tone: StatusTone, title: string, message: string): void {
  if (!statusBox || !statusTitle || !statusMessage) return;

  statusBox.classList.remove(
    'hidden',
    'border-blue-400/35',
    'bg-blue-950/70',
    'text-blue-100',
    'border-amber-400/40',
    'bg-amber-950/70',
    'text-amber-100',
    'border-red-400/45',
    'bg-red-950/75',
    'text-red-100',
    'border-emerald-400/45',
    'bg-emerald-950/75',
    'text-emerald-100'
  );

  if (tone === 'warning') {
    statusBox.classList.add('border-amber-400/40', 'bg-amber-950/70', 'text-amber-100');
  } else if (tone === 'error') {
    statusBox.classList.add('border-red-400/45', 'bg-red-950/75', 'text-red-100');
  } else if (tone === 'success') {
    statusBox.classList.add('border-emerald-400/45', 'bg-emerald-950/75', 'text-emerald-100');
  } else {
    statusBox.classList.add('border-blue-400/35', 'bg-blue-950/70', 'text-blue-100');
  }

  statusTitle.textContent = title;
  statusMessage.textContent = message;
}

function clearStatus(): void {
  if (!statusBox) return;
  statusBox.classList.add('hidden');
}

function setBusy(busy: boolean, label?: string): void {
  if (btnGooglePopup) {
    btnGooglePopup.disabled = busy;
  }
  if (btnGoogleRedirect) {
    btnGoogleRedirect.disabled = busy;
  }
  if (btnGoogleLabel) {
    btnGoogleLabel.textContent =
      label ?? (busy ? 'Connexion en cours...' : 'Sign in with Gmail');
  }
}

function getRedirectTarget(): string {
  const params = new URLSearchParams(window.location.search);
  return sanitizePostLoginRedirect(
    params.get('next'),
    DEFAULT_POST_LOGIN_REDIRECT
  );
}

function getOrCreateSharedApp(activeConfig: FirebaseOptions): FirebaseApp {
  return getApps().length > 0 ? getApp() : initializeApp(activeConfig);
}

let isSigningIn = false;
let redirectScheduled = false;

function handleAuthenticatedUser(
  user: User,
  auth: Auth,
  activeProjectId?: string
): void {
  const targetUrl = getRedirectTarget();

  if (authActionsBox) authActionsBox.classList.add('hidden');
  if (connectedCard) connectedCard.classList.remove('hidden');
  if (connectedName) {
    connectedName.textContent = user.displayName || 'Compte Google connecté';
  }
  if (connectedEmail) {
    connectedEmail.textContent = user.email || '';
  }
  if (btnContinueToSite) {
    btnContinueToSite.href = targetUrl;
  }

  showStatus(
    'success',
    'Connexion réussie',
    'Redirection automatique vers RWS CARS en cours...'
  );

  if (btnSwitchAccount) {
    btnSwitchAccount.onclick = async () => {
      redirectScheduled = false;
      try {
        await signOut(auth);
        if (connectedCard) connectedCard.classList.add('hidden');
        if (authActionsBox) authActionsBox.classList.remove('hidden');
        clearStatus();
        setBusy(false);
      } catch (err) {
        const diag = formatFirebaseLoginError(err, {
          hostname: window.location.hostname,
          projectId: activeProjectId,
        });
        showStatus('error', diag.title, diag.message);
      }
    };
  }

  // Smoothly redirect to RWS CARS unless ?stay=1 is explicitly set
  const params = new URLSearchParams(window.location.search);
  if (params.get('stay') !== '1' && !redirectScheduled) {
    redirectScheduled = true;
    window.setTimeout(() => {
      if (redirectScheduled) {
        window.location.replace(targetUrl);
      }
    }, 550);
  }
}

initStudioBackdropAnimations();

async function initDedicatedLogin(): Promise<void> {
  const resolved = resolveActiveFirebaseConfig(
    customFirebaseConfig,
    projectFirebaseConfig
  );

  if (!resolved.config) {
    showStatus(
      'warning',
      'Configuration Firebase requise',
      `Collez votre objet firebaseConfig dans src/loginFirebaseConfig.ts (champs manquants : ${resolved.missingFields.join(', ')}).`
    );

    const handleUnconfiguredClick = () => {
      showStatus(
        'warning',
        'Configuration Firebase manquante',
        'Ouvrez src/loginFirebaseConfig.ts et collez votre objet firebaseConfig, puis rechargez login.html.'
      );
    };

    btnGooglePopup?.addEventListener('click', handleUnconfiguredClick);
    btnGoogleRedirect?.addEventListener('click', handleUnconfiguredClick);
    return;
  }

  const activeConfig = resolved.config;
  const app = getOrCreateSharedApp(activeConfig);
  const auth = getAuth(app);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  // Ensure reliable session persistence across redirect flows and back to /
  try {
    await setPersistence(auth, browserLocalPersistence);
  } catch {
    try {
      await setPersistence(auth, browserSessionPersistence);
    } catch {
      // Fallback to Firebase Auth default persistence
    }
  }

  // Complete pending signInWithRedirect result first (if returning from Google)
  try {
    const redirectResult = await getRedirectResult(auth);
    if (redirectResult?.user) {
      handleAuthenticatedUser(redirectResult.user, auth, activeConfig.projectId);
    }
  } catch (err) {
    const diag = formatFirebaseLoginError(err, {
      hostname: window.location.hostname,
      projectId: activeConfig.projectId,
    });
    showStatus('error', diag.title, diag.message);
  }

  // Keep state synced if already signed in
  onAuthStateChanged(auth, (user) => {
    if (user) {
      handleAuthenticatedUser(user, auth, activeConfig.projectId);
    }
  });

  async function triggerRedirectSignIn(): Promise<void> {
    if (isSigningIn) return;
    isSigningIn = true;
    clearStatus();
    setBusy(true, 'Redirection vers Google...');
    try {
      await signInWithRedirect(auth, provider);
    } catch (err) {
      isSigningIn = false;
      setBusy(false);
      const diag = formatFirebaseLoginError(err, {
        hostname: window.location.hostname,
        projectId: activeConfig.projectId,
      });
      showStatus('error', diag.title, diag.message);
    }
  }

  async function triggerPopupSignIn(): Promise<void> {
    if (isSigningIn) return;
    isSigningIn = true;
    clearStatus();
    setBusy(true, 'Ouverture de Google...');

    try {
      const result = await signInWithPopup(auth, provider);
      isSigningIn = false;
      if (result.user) {
        handleAuthenticatedUser(result.user, auth, activeConfig.projectId);
      }
    } catch (err) {
      const code = extractFirebaseErrorCode(err);

      // Automatic fallback to signInWithRedirect when popup is blocked or unsupported
      if (shouldFallbackToRedirect(code)) {
        showStatus(
          'info',
          'Basculement en redirection directe',
          'La fenêtre popup a été bloquée ou interrompue par le navigateur. Redirection sécurisée vers Google en cours...'
        );
        setBusy(true, 'Redirection vers Google...');
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr) {
          isSigningIn = false;
          setBusy(false);
          const diag = formatFirebaseLoginError(redirectErr, {
            hostname: window.location.hostname,
            projectId: activeConfig.projectId,
          });
          showStatus('error', diag.title, diag.message);
          return;
        }
      }

      isSigningIn = false;
      setBusy(false);
      const diag = formatFirebaseLoginError(err, {
        hostname: window.location.hostname,
        projectId: activeConfig.projectId,
      });
      showStatus('error', diag.title, diag.message);
    }
  }

  btnGooglePopup?.addEventListener('click', () => {
    void triggerPopupSignIn();
  });

  btnGoogleRedirect?.addEventListener('click', () => {
    void triggerRedirectSignIn();
  });
}

void initDedicatedLogin();
