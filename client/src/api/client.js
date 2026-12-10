const DEFAULT_API_BASE_URL = '/api/v1';

export class ApiError extends Error {
  constructor(message, { status = 500, code = 'API_ERROR', errors = [] } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export function getApiBaseUrl() {
  const configured =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '');
  }
  return DEFAULT_API_BASE_URL;
}

/**
 * Shared JSON API client using relative /api/v1 paths by default (never hardcodes localhost).
 * Sensitive auth tokens are never read from or persisted to localStorage.
 */
export async function apiRequest(
  path,
  { method = 'GET', body, headers = {}, token, signal, fetchImpl = fetch, baseUrl } = {}
) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl || getApiBaseUrl()}${normalizedPath}`;

  const requestHeaders = {
    Accept: 'application/json',
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(typeof token === 'string' && token.trim().length > 0
      ? { Authorization: `Bearer ${token.trim()}` }
      : {}),
    ...headers,
  };

  let response;
  try {
    response = await fetchImpl(url, {
      method,
      headers: requestHeaders,
      credentials: 'include',
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(signal ? { signal } : {}),
    });
  } catch (networkError) {
    throw new ApiError(networkError?.message || 'Unable to reach the server', {
      status: 0,
      code: 'NETWORK_ERROR',
    });
  }

  let payload = null;
  const contentType = response.headers?.get?.('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(payload?.message || `Request failed with status ${response.status}`, {
      status: response.status,
      code: payload?.code || (response.status === 401 ? 'UNAUTHENTICATED' : 'REQUEST_FAILED'),
      errors: Array.isArray(payload?.errors) ? payload.errors : [],
    });
  }

  return payload;
}
