/**
 * Centralized API client. Every network call in the app goes through here.
 *
 *  - Base URL comes from EXPO_PUBLIC_API_BASE_URL (never hard-coded localhost
 *    in production — see .env.example for Android emulator / LAN guidance).
 *  - Attaches the Bearer access token; explicit Authorization headers (the
 *    registration / password-reset purpose tokens) always win.
 *  - 401 on a call that carried the access token raises a session-expired
 *    event; the auth provider reacts (the token really was rejected).
 *  - 15 s timeout, errors normalized to ApiError, tokens never logged.
 */
import axios, { AxiosError, AxiosRequestConfig } from 'axios';

import { ApiError, toApiError } from './errors';
import { getAccessToken } from './session';

const envBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
// Production builds must never fall back to localhost — fail loudly instead.
if (!envBaseUrl && !__DEV__) {
  throw new Error(
    'EXPO_PUBLIC_API_BASE_URL is not set. Configure mobile/.env before creating a release build.',
  );
}

export const API_BASE_URL: string = envBaseUrl ?? 'http://localhost:8000/api/v1';

/** Origin of the API (for resolving root-relative media paths). */
export const API_ORIGIN: string = (() => {
  try {
    return new URL(API_BASE_URL).origin;
  } catch {
    return '';
  }
})();

const TIMEOUT_MS = 15_000;

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: TIMEOUT_MS,
});

// ---- request: attach the right token ---------------------------------------
api.interceptors.request.use((config) => {
  const explicit = config.headers?.Authorization;
  if (explicit) return config; // purpose tokens passed explicitly always win

  const token = getAccessToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ---- response: normalize errors + broadcast session expiry -----------------
type UnauthorizedHandler = (error: ApiError) => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/** The auth provider registers here to react to a rejected access token. */
export function onUnauthorized(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const apiError = toApiError(error);

    // Only broadcast when the failed request actually carried the current
    // access token — registration / reset purpose tokens get their own 401
    // handling on those screens ("session expired, start over").
    const token = getAccessToken();
    const sentAuth = String(error?.config?.headers?.Authorization ?? '');
    if (apiError.status === 401 && token && sentAuth === `Bearer ${token}`) {
      unauthorizedHandler?.(apiError);
    }

    return Promise.reject(apiError);
  },
);

/** Convenience type for callers passing React Query's abort signal. */
export type RequestConfig = AxiosRequestConfig;

export { ApiError };
