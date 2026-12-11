let csrf = '';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function api<T = any>(path: string, method = 'GET', body?: unknown, retried = false): Promise<T> {
  const res = await fetch(`/api/v1${path}`, {
    method,
    cache: 'no-store',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(method !== 'GET' ? { 'X-CSRF-Token': csrf } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  const token = res.headers.get('X-CSRF-Token') ?? data?.csrfToken;
  if (token) csrf = token;

  // A stale CSRF token is renewed by the refusal itself: retry once.
  if (res.status === 403 && method !== 'GET' && !retried && (!data?.reason || data.reason === 'csrf_invalid')) {
    if (!token) await api('/auth/me');
    return api<T>(path, method, body, true);
  }
  if (res.status === 401 && path !== '/auth/login' && location.pathname !== '/login') {
    location.assign('/login');
  }
  if (!res.ok) throw new ApiError(data?.error ?? `Erro ${res.status}`, res.status);
  return data as T;
}
