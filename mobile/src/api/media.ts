/**
 * Media helpers.
 *
 * The API returns root-relative image paths (e.g.
 * `/api/v1/listings/media/<id>/<file>.jpg`). In a browser those resolve
 * against the web origin; in React Native they must be prefixed with the API
 * origin (mirrors client/src/utils/media.js). Absolute, data: and file: URLs
 * pass through untouched.
 *
 * Private images (college ID, message attachments, report evidence) are only
 * reachable with an Authorization header, which <Image> cannot send — those
 * are downloaded through `downloadPrivateMedia` into the cache directory and
 * returned as a file:// URI.
 */
import { cacheDirectory, downloadAsync } from 'expo-file-system/legacy';

import { API_ORIGIN, API_BASE_URL } from './client';
import { getAccessToken } from './session';

const CACHE_DIR = cacheDirectory ?? '';

export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^(https?:|blob:|data:|file:)/i.test(path)) return path;
  return `${API_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`;
}

/**
 * Download an authenticated (private) image to a cache file and return a
 * file:// URI usable by <Image>. Throws ApiError-ish on failure.
 */
export async function downloadPrivateMedia(
  path: string | null | undefined,
): Promise<string | null> {
  const url = mediaUrl(path);
  if (!url) return null;
  const token = getAccessToken();
  if (!token) throw new Error('Not signed in');

  const safeName = url.replace(/[^a-zA-Z0-9]/g, '_').slice(-80);
  const target = `${CACHE_DIR}cc_${safeName}`;
  const result = await downloadAsync(url, target, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (result.status >= 400) {
    const error = new Error(`Media download failed (${result.status})`) as Error & {
      status: number;
    };
    error.status = result.status;
    throw error;
  }
  return result.uri;
}

/** Remove cached private media (call on screen unmount for large sets). */
export async function clearMediaCache(): Promise<void> {
  if (!CACHE_DIR) return;
  try {
    const { deleteAsync, readDirectoryAsync } = await import('expo-file-system/legacy');
    const names = await readDirectoryAsync(CACHE_DIR);
    await Promise.all(
      names
        .filter((name) => name.startsWith('cc_'))
        .map((name) => deleteAsync(`${CACHE_DIR}${name}`, { idempotent: true })),
    );
  } catch {
    /* cache cleanup is best-effort */
  }
}

export { API_BASE_URL };
