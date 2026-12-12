/**
 * Unit tests for API error parsing — mirrors client/src/utils/apiError.js and
 * the server's shapes: plain string detail / {code,message} / 422 [{field,message}]
 * plus 429 retry_after (header or body) and network failures.
 */
import { ApiError, getErrorCode, getErrorMessage, getFieldErrors, toApiError } from '../errors';

const axiosError = (status: number, data: unknown, headers: Record<string, unknown> = {}) =>
  ({
    isAxiosError: true,
    message: 'Request failed',
    response: { status, data, headers: { 'content-type': 'application/json', ...headers } },
  }) as never;

describe('toApiError — structured {code,message} detail', () => {
  it('reads code and message from detail', () => {
    const error = toApiError(axiosError(400, { detail: { code: 'otp_invalid', message: 'The code is incorrect.' } }));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.code).toBe('otp_invalid');
    expect(error.message).toBe('The code is incorrect.');
  });
});

describe('toApiError — plain string detail', () => {
  it('uses the string as the message', () => {
    const error = toApiError(axiosError(401, { detail: 'Invalid credentials.' }));
    expect(error.status).toBe(401);
    expect(error.message).toBe('Invalid credentials.');
    expect(error.code).toBeNull();
    expect(error.isUnauthorized).toBe(true);
  });
});

describe('toApiError — FastAPI 422 field arrays', () => {
  it('collects every field message and surfaces the first for banners', () => {
    const error = toApiError(
      axiosError(422, {
        detail: [
          { field: 'phone', message: 'Enter a valid mobile number.' },
          { field: 'password', message: 'Password is too weak.' },
        ],
      }),
    );
    expect(error.status).toBe(422);
    expect(getFieldErrors(error)).toEqual({
      phone: 'Enter a valid mobile number.',
      password: 'Password is too weak.',
    });
    expect(error.message).toBe('Enter a valid mobile number.');
  });

  it('returns {} for non-422 errors', () => {
    expect(getFieldErrors(axiosError(400, { detail: { code: 'x', message: 'y' } }))).toEqual({});
  });
});

describe('toApiError — 429 rate limits', () => {
  it('reads retry_after from the header', () => {
    const error = toApiError(axiosError(429, { detail: 'Too many requests' }, { 'retry-after': '42' }));
    expect(error.isRateLimited).toBe(true);
    expect(error.retryAfterSeconds).toBe(42);
  });

  it('reads retry_after from the body when present', () => {
    const error = toApiError(axiosError(429, { detail: { code: 'otp_hourly_limit', message: 'Slow down', retry_after: 90 } }));
    expect(error.retryAfterSeconds).toBe(90);
  });
});

describe('toApiError — network / no response', () => {
  it('marks reachability failures with a friendly message', () => {
    const error = toApiError({ isAxiosError: true, message: 'Network Error' });
    expect(error.isNetworkError).toBe(true);
    expect(error.status).toBeNull();
    expect(error.message).toMatch(/reach the server/i);
  });

  it('passes through ApiError instances unchanged', () => {
    const original = new ApiError({ status: 404, message: 'Gone' });
    expect(toApiError(original)).toBe(original);
    expect(original.isNotFound).toBe(true);
  });
});

describe('screen helpers', () => {
  it('getErrorMessage prefers the server message, then falls back', () => {
    expect(getErrorMessage(axiosError(400, { detail: 'Pick a category.' }))).toBe('Pick a category.');
    expect(getErrorMessage(axiosError(500, { detail: 'boom' }), 'Custom')).toBe('boom');
    // No response → network message (not the custom fallback)
    expect(getErrorMessage({ message: 'Network Error' })).toMatch(/reach the server/i);
    // Structured fallback when nothing else applies
    expect(getErrorMessage(new ApiError({ status: null, message: '' }), 'Custom')).toBe('Custom');
  });

  it('getErrorCode returns the machine code or null', () => {
    expect(getErrorCode(axiosError(401, { detail: { code: 'invalid_credentials', message: 'x' } }))).toBe(
      'invalid_credentials',
    );
    expect(getErrorCode(axiosError(404, { detail: 'nope' }))).toBeNull();
  });
});
