import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatFirebaseLoginError,
  isValidGmailAddress,
  normalizeGmailAddress,
  resolveActiveFirebaseConfig,
  sanitizePostLoginRedirect,
  shouldFallbackToRedirect,
  validateLoginFirebaseConfig,
} from './loginAuthLogic';

test('validateLoginFirebaseConfig rejects empty or placeholder configs and accepts real configs', () => {
  const emptyResult = validateLoginFirebaseConfig({});
  assert.equal(emptyResult.valid, false);
  assert.deepEqual(emptyResult.missingFields, ['apiKey', 'authDomain', 'projectId']);

  const placeholderResult = validateLoginFirebaseConfig({
    apiKey: 'YOUR_API_KEY',
    authDomain: 'votre-projet.firebaseapp.com',
    projectId: 'my-project',
  });
  assert.equal(placeholderResult.valid, false);
  assert.deepEqual(placeholderResult.missingFields, ['apiKey', 'authDomain']);

  const validResult = validateLoginFirebaseConfig({
    apiKey: 'AIzaSyRealKeyValue123456',
    authDomain: 'rws-cars-prod.firebaseapp.com',
    projectId: 'rws-cars-prod',
  });
  assert.equal(validResult.valid, true);
  assert.deepEqual(validResult.missingFields, []);
});

test('sanitizePostLoginRedirect allows safe relative paths and blocks open redirects or login loops', () => {
  assert.equal(sanitizePostLoginRedirect(null), '/');
  assert.equal(sanitizePostLoginRedirect('/'), '/');
  assert.equal(sanitizePostLoginRedirect('/?view=agency'), '/?view=agency');
  assert.equal(sanitizePostLoginRedirect('/login.html'), '/');
  assert.equal(sanitizePostLoginRedirect('/login.html?next=/'), '/');
  assert.equal(sanitizePostLoginRedirect('https://evil.example.com'), '/');
  assert.equal(sanitizePostLoginRedirect('//evil.example.com/phish'), '/');
  assert.equal(sanitizePostLoginRedirect('javascript:alert(1)'), '/');
});

test('shouldFallbackToRedirect only triggers automatic redirect fallback for popup/environment blocks', () => {
  assert.equal(shouldFallbackToRedirect('auth/popup-blocked'), true);
  assert.equal(shouldFallbackToRedirect('auth/operation-not-supported-in-this-environment'), true);
  assert.equal(shouldFallbackToRedirect('auth/internal-error'), true);
  assert.equal(shouldFallbackToRedirect('auth/popup-closed-by-user'), false);
  assert.equal(shouldFallbackToRedirect('auth/unauthorized-domain'), false);
});

test('formatFirebaseLoginError gives exact diagnostics including hostname and projectId for unauthorized-domain', () => {
  const diag = formatFirebaseLoginError(
    { code: 'auth/unauthorized-domain' },
    { hostname: '192.168.0.103', projectId: 'rws-cars-perso' }
  );
  assert.equal(diag.code, 'auth/unauthorized-domain');
  assert.match(diag.message, /192\.168\.0\.103/);
  assert.match(diag.message, /rws-cars-perso/);
  assert.equal(diag.suggestRedirect, false);

  const popupClosed = formatFirebaseLoginError({ code: 'auth/popup-closed-by-user' });
  assert.equal(popupClosed.suggestRedirect, true);
  assert.match(popupClosed.message, /redirection directe/i);
});

test('isValidGmailAddress strictly accepts valid @gmail.com and @googlemail.com emails', () => {
  assert.equal(isValidGmailAddress('rayaneerraqui3@gmail.com'), true);
  assert.equal(isValidGmailAddress('  Karim.ElAmrani+rws@GMAIL.COM '), true);
  assert.equal(isValidGmailAddress('client@googlemail.com'), true);
  assert.equal(normalizeGmailAddress('  Karim@GMAIL.COM '), 'karim@gmail.com');

  assert.equal(isValidGmailAddress(''), false);
  assert.equal(isValidGmailAddress(null), false);
  assert.equal(isValidGmailAddress('user@yahoo.com'), false);
  assert.equal(isValidGmailAddress('user@gmail.co'), false);
  assert.equal(isValidGmailAddress('@gmail.com'), false);
  assert.equal(isValidGmailAddress('not an email@gmail.com'), false);
});

test('resolveActiveFirebaseConfig prefers custom config and falls back to project config when empty', () => {
  const projectCfg = {
    apiKey: 'AIzaProjectKey123',
    authDomain: 'project-default.firebaseapp.com',
    projectId: 'project-default',
  };
  const customCfg = {
    apiKey: 'AIzaCustomKey999',
    authDomain: 'rws-custom.firebaseapp.com',
    projectId: 'rws-custom',
  };

  const whenEmpty = resolveActiveFirebaseConfig({}, projectCfg);
  assert.equal(whenEmpty.source, 'project');
  assert.equal(whenEmpty.config?.projectId, 'project-default');

  const whenCustom = resolveActiveFirebaseConfig(customCfg, projectCfg);
  assert.equal(whenCustom.source, 'custom');
  assert.equal(whenCustom.config?.projectId, 'rws-custom');

  const whenBothEmpty = resolveActiveFirebaseConfig({}, {});
  assert.equal(whenBothEmpty.source, 'none');
  assert.equal(whenBothEmpty.config, null);
});
