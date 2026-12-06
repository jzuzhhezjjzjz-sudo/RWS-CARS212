import type { FirebaseOptions } from 'firebase/app';

export const FIRST_VISIT_GMAIL_STORAGE_KEY = 'rws_first_visit_gmail_v1';

export interface LoginConfigValidationResult {
  valid: boolean;
  missingFields: ('apiKey' | 'authDomain' | 'projectId')[];
}

export interface FirebaseLoginErrorDisplay {
  code: string;
  title: string;
  message: string;
  suggestRedirect: boolean;
}

const REQUIRED_FIELDS: ('apiKey' | 'authDomain' | 'projectId')[] = [
  'apiKey',
  'authDomain',
  'projectId',
];

/**
 * Normalizes a Gmail address (trimmed & lowercased).
 */
export function normalizeGmailAddress(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Validates that the visitor entered a syntactically valid Gmail address
 * (@gmail.com or @googlemail.com) on their first visit.
 */
export function isValidGmailAddress(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const email = normalizeGmailAddress(raw);
  if (email.length < 11 || email.length > 120) return false;
  return /^[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?@(?:gmail|googlemail)\.com$/.test(
    email
  );
}

/**
 * Checks whether the user has pasted their real Firebase config into
 * src/loginFirebaseConfig.ts before attempting to initialize Firebase Auth.
 */
export function validateLoginFirebaseConfig(
  config: FirebaseOptions | null | undefined
): LoginConfigValidationResult {
  if (!config || typeof config !== 'object') {
    return { valid: false, missingFields: [...REQUIRED_FIELDS] };
  }

  const missingFields = REQUIRED_FIELDS.filter((field) => {
    const raw = config[field];
    if (typeof raw !== 'string') return true;
    const trimmed = raw.trim();
    if (trimmed.length === 0) return true;
    if (/^(YOUR[_-]|REPLACE[_-]|TODO|EXAMPLE|VOTRE[_-])/i.test(trimmed)) return true;
    return false;
  });

  return {
    valid: missingFields.length === 0,
    missingFields,
  };
}

export interface ResolvedFirebaseConfig {
  config: FirebaseOptions | null;
  source: 'custom' | 'project' | 'none';
  missingFields: ('apiKey' | 'authDomain' | 'projectId')[];
}

/**
 * Resolves the single Firebase configuration shared by login.html and the main app:
 * - Uses the user's pasted config in src/loginFirebaseConfig.ts whenever filled in.
 * - Falls back to the provisioned project config when src/loginFirebaseConfig.ts is empty,
 *   guaranteeing login.html and index.html always share the exact same Firebase Auth session.
 */
export function resolveActiveFirebaseConfig(
  customConfig: FirebaseOptions | null | undefined,
  projectConfig: FirebaseOptions | null | undefined
): ResolvedFirebaseConfig {
  const customCheck = validateLoginFirebaseConfig(customConfig);
  if (customCheck.valid && customConfig) {
    return { config: customConfig, source: 'custom', missingFields: [] };
  }

  const projectCheck = validateLoginFirebaseConfig(projectConfig);
  if (projectCheck.valid && projectConfig) {
    return { config: projectConfig, source: 'project', missingFields: [] };
  }

  return {
    config: null,
    source: 'none',
    missingFields: customCheck.missingFields,
  };
}

/**
 * Prevents open redirects and self-redirect loops (/login.html -> /login.html).
 * Only allows same-origin relative paths starting with a single "/".
 */
export function sanitizePostLoginRedirect(
  nextParam: string | null | undefined,
  fallback: string = '/'
): string {
  const safeFallback =
    fallback.startsWith('/') && !fallback.startsWith('//') ? fallback : '/';
  if (!nextParam) return safeFallback;

  const candidate = nextParam.trim();
  if (!candidate.startsWith('/') || candidate.startsWith('//')) {
    return safeFallback;
  }
  if (/[\r\n]/.test(candidate)) {
    return safeFallback;
  }
  // Avoid infinite redirect loop back to login.html
  if (/^\/login\.html(?:$|[?#])/i.test(candidate)) {
    return safeFallback;
  }
  return candidate;
}

/**
 * Returns true when a popup auth error should cleanly fall back to
 * signInWithRedirect instead of leaving the user stuck on a blocked popup.
 */
export function shouldFallbackToRedirect(errorCode: string): boolean {
  return (
    errorCode === 'auth/popup-blocked' ||
    errorCode === 'auth/operation-not-supported-in-this-environment' ||
    errorCode === 'auth/internal-error'
  );
}

/**
 * Extracts Firebase Auth error code safely from any thrown error value.
 */
export function extractFirebaseErrorCode(error: unknown): string {
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    typeof (error as { code?: unknown }).code === 'string'
  ) {
    return (error as { code: string }).code;
  }
  return 'auth/unknown';
}

/**
 * Produces accurate, actionable French diagnostics for Firebase Auth errors
 * without masking real root causes behind a generic popup error message.
 */
export function formatFirebaseLoginError(
  error: unknown,
  context: { hostname?: string; projectId?: string } = {}
): FirebaseLoginErrorDisplay {
  const code = extractFirebaseErrorCode(error);
  const host = context.hostname || 'ce domaine';
  const project = context.projectId || 'votre projet Firebase';

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        title: `Domaine non autorisé (${code})`,
        message: `Le domaine « ${host} » n’est pas autorisé dans le projet Firebase « ${project} ». Vérifiez dans Firebase Console → Authentication → Settings → Authorized domains que « ${host} » est ajouté exactement dans CE projet (et que votre configuration dans src/loginFirebaseConfig.ts correspond bien à ce projet).`,
        suggestRedirect: false,
      };
    case 'auth/popup-blocked':
      return {
        code,
        title: `Fenêtre popup bloquée (${code})`,
        message:
          'Votre navigateur a bloqué la fenêtre de connexion Google. Utilisez le bouton « Se connecter par redirection directe » ci-dessous pour vous connecter sans popup.',
        suggestRedirect: true,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        title: `Fenêtre fermée avant la fin (${code})`,
        message:
          'La fenêtre Google s’est fermée avant la fin de l’authentification. Si Chrome ferme la fenêtre automatiquement, cliquez sur « Se connecter par redirection directe » ci-dessous.',
        suggestRedirect: true,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        title: `Demande déjà en cours (${code})`,
        message:
          'Une autre fenêtre de connexion Google était déjà ouverte. Patientez un instant puis réessayez ou utilisez la redirection directe.',
        suggestRedirect: true,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        title: `Fournisseur Google désactivé (${code})`,
        message: `La connexion Google n’est pas activée sur le projet « ${project} ». Activez Google dans Firebase Console → Authentication → Sign-in method.`,
        suggestRedirect: false,
      };
    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
      return {
        code,
        title: `Clé API Firebase invalide (${code})`,
        message:
          'Vérifiez les valeurs collées dans src/loginFirebaseConfig.ts (apiKey, authDomain, projectId) depuis votre Firebase Console.',
        suggestRedirect: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        title: `Erreur réseau (${code})`,
        message:
          'Impossible de joindre Firebase Auth. Vérifiez votre connexion Internet puis réessayez.',
        suggestRedirect: false,
      };
    default: {
      const detail =
        error instanceof Error && error.message
          ? ` (${error.message})`
          : '';
      return {
        code,
        title: `Erreur d’authentification (${code})`,
        message: `La connexion Google n’a pas pu aboutir${detail}. Vous pouvez essayer la connexion par redirection directe ci-dessous.`,
        suggestRedirect: true,
      };
    }
  }
}
