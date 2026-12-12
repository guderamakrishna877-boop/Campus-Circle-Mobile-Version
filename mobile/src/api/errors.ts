/**
 * Normalizes the three error body shapes the FastAPI backend returns:
 *   1. plain string                    -> { detail: "message" }
 *   2. structured app error            -> { detail: { code, message } }
 *   3. request validation errors (422) -> { detail: [{ field, message }, ...] }
 * plus 429 rate limits carrying `retry_after`.
 */

export interface FieldErrors {
  [field: string]: string;
}

export class ApiError extends Error {
  readonly status: number | null;
  readonly code: string | null;
  readonly fieldErrors: FieldErrors;
  readonly retryAfterSeconds: number | null;
  /** True when the device could not reach the server at all. */
  readonly isNetworkError: boolean;

  constructor(init: {
    status: number | null;
    message: string;
    code?: string | null;
    fieldErrors?: FieldErrors;
    retryAfterSeconds?: number | null;
    isNetworkError?: boolean;
  }) {
    super(init.message);
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code ?? null;
    this.fieldErrors = init.fieldErrors ?? {};
    this.retryAfterSeconds = init.retryAfterSeconds ?? null;
    this.isNetworkError = init.isNetworkError ?? false;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }
}

const FALLBACK = 'Something went wrong. Please try again.';
const NETWORK_MSG =
  'Unable to reach the server. Please check your connection and try again.';

interface AxiosLikeError {
  message?: string;
  response?: {
    status?: number;
    headers?: Record<string, unknown>;
    data?: {
      detail?: unknown;
      code?: string;
      message?: string;
    };
  };
}

/** Convert any thrown value into a display-ready ApiError. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const err = error as AxiosLikeError;

  if (!err?.response) {
    // No HTTP response: offline, DNS failure, timeout, or cancellation.
    if (err?.message === 'canceled' || err?.message === 'Cancelled') {
      return new ApiError({ status: null, message: 'Request cancelled.' });
    }
    return new ApiError({
      status: null,
      message: err?.message === 'Network Error' ? NETWORK_MSG : NETWORK_MSG,
      isNetworkError: true,
    });
  }

  const { status = null, data } = err.response;
  const detail = data?.detail;

  let message = FALLBACK;
  let code: string | null = data?.code ?? null;
  const fieldErrors: FieldErrors = {};

  if (typeof detail === 'string') {
    message = detail;
    code = data?.code ?? null;
  } else if (Array.isArray(detail)) {
    // 422 validation — first field message wins for the banner; all kept for forms.
    for (const item of detail) {
      if (item?.field && !fieldErrors[item.field]) {
        fieldErrors[item.field] = item.message ?? FALLBACK;
      }
    }
    message =
      detail.find((d: { message?: string }) => d?.message)?.message ?? FALLBACK;
  } else if (detail && typeof detail === 'object') {
    message = (detail as { message?: string }).message ?? FALLBACK;
    code = (detail as { code?: string }).code ?? code;
  }

  let retryAfter: number | null = null;
  const header = err.response.headers?.['retry-after'];
  if (header !== undefined && header !== null) {
    const parsed = Number.parseInt(String(header), 10);
    if (Number.isFinite(parsed) && parsed > 0) retryAfter = parsed;
  }
  if (status === 429 && typeof (detail as { retry_after?: number })?.retry_after === 'number') {
    retryAfter = (detail as { retry_after: number }).retry_after;
  }

  return new ApiError({ status, message, code, fieldErrors, retryAfterSeconds: retryAfter });
}

/** Display message for any error — mirrors web `getErrorMessage`. */
export function getErrorMessage(error: unknown, fallback: string = FALLBACK): string {
  const apiError = toApiError(error);
  if (apiError.message && apiError.message !== FALLBACK) return apiError.message;
  if (apiError.isNetworkError) return NETWORK_MSG;
  return fallback;
}

export function getErrorCode(error: unknown): string | null {
  return toApiError(error).code;
}

export function getFieldErrors(error: unknown): FieldErrors {
  return toApiError(error).fieldErrors;
}
