/**
 * Token session — the single source of truth for credentials on device.
 *
 * Security posture mirrors the web app (client/src/utils/storage.js):
 *  - The post-login ACCESS token is the only credential persisted, and it is
 *    kept in expo-secure-store (Keychain / Android Keystore) — never
 *    AsyncStorage, never plaintext.
 *  - The REGISTRATION and PASSWORD-RESET tokens live in memory only, so a
 *    leaked device backup can't be used to resume an in-progress signup or
 *    password reset.
 *  - No token value is ever logged.
 */
import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'cc_access_token';

let accessToken: string | null = null;
let registrationToken: string | null = null;
let resetToken: string | null = null;
let hydrated = false;

type Listener = () => void;
const listeners = new Set<Listener>();

function notify() {
  listeners.forEach((l) => l());
}

/** Subscribe to token changes (used by the auth provider). */
export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Load the persisted access token once at app start. */
export async function hydrateSession(): Promise<string | null> {
  if (hydrated) return accessToken;
  try {
    const stored = await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
    accessToken = stored;
  } catch {
    // SecureStore unavailable (e.g. simulator keychain hiccup) — start signed out
    // rather than crashing; the user can simply log in again.
    accessToken = null;
  }
  hydrated = true;
  notify();
  return accessToken;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function isAuthenticated(): boolean {
  return accessToken !== null;
}

/** Persist + expose the access token after a successful login. */
export async function setAccessToken(token: string): Promise<void> {
  accessToken = token;
  notify();
  try {
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token);
  } catch {
    // Session still works in memory for this run; next launch asks to sign in.
  }
}

/** Clear the access token (explicit logout or confirmed session expiry). */
export async function clearAccessToken(): Promise<void> {
  accessToken = null;
  notify();
  try {
    await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
  } catch {
    /* best-effort — token is already dropped from memory */
  }
}

// ---- purpose-limited tokens: memory only, never persisted -----------------
export function setRegistrationToken(token: string | null): void {
  registrationToken = token;
}
export function getRegistrationToken(): string | null {
  return registrationToken;
}
export function setResetToken(token: string | null): void {
  resetToken = token;
}
export function getResetToken(): string | null {
  return resetToken;
}
/** Wipe every credential — used by logout and session expiry. */
export async function clearAllTokens(): Promise<void> {
  registrationToken = null;
  resetToken = null;
  await clearAccessToken();
}
