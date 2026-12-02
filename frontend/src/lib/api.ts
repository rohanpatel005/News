const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
const TOKEN_STORAGE_KEY = 'pulseai_api_token';
const ENV_API_TOKEN = (import.meta.env.VITE_API_AUTH_TOKEN || '').trim();

export function getStoredApiToken(): string {
  return (
    localStorage.getItem(TOKEN_STORAGE_KEY) ||
    ENV_API_TOKEN ||
    'dev-local-api-token-change-in-production'
  );
}

export function setStoredApiToken(token: string) {
  const trimmed = token.trim();
  if (!trimmed) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } else {
    localStorage.setItem(TOKEN_STORAGE_KEY, trimmed);
  }
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const execute = async (token: string) => {
    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('X-API-Key', token);
    }

    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    });
    const payload = await res.json().catch(() => null);
    return { res, payload };
  };

  let { res, payload } = await execute(getStoredApiToken());

  // If a stale localStorage token fails with 401 while VITE_API_AUTH_TOKEN is configured, recover automatically.
  if (
    res.status === 401 &&
    ENV_API_TOKEN &&
    localStorage.getItem(TOKEN_STORAGE_KEY) &&
    localStorage.getItem(TOKEN_STORAGE_KEY) !== ENV_API_TOKEN
  ) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    ({ res, payload } = await execute(ENV_API_TOKEN));
  }

  if (!res.ok || !payload?.success) {
    if (res.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pulseai:unauthorized'));
    }
    const msg = payload?.error?.message || `Request failed with status ${res.status}`;
    const code = payload?.error?.code || 'REQUEST_FAILED';
    throw new ApiError(res.status, msg, code);
  }

  return payload.data as T;
}
