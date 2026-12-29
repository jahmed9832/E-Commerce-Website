// Internal BFF gateway client.
// Communicates only with same-origin /_gateway using HttpOnly session cookies
// and custom CSRF defense-in-depth header. No API keys or secrets live in client code.

const GATEWAY_BASE = '/_gateway';

export class GatewayError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function gatewayFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-TSC-Client', '1');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${GATEWAY_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new GatewayError(data.error || 'Request failed.', response.status);
  }
  return data as T;
}
