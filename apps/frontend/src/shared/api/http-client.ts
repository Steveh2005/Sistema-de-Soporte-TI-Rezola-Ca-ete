export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
let csrfToken: string | undefined;

export function setCsrfToken(token: string): void {
  csrfToken = token;
}

async function request<T>(path: `/${string}`, init: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    credentials: 'same-origin',
    ...init,
    headers: { Accept: 'application/json', ...init.headers },
  });
  if (!response.ok) {
    let message = `La solicitud falló con HTTP ${response.status}.`;
    try {
      const body = (await response.json()) as { message?: string };
      if (body.message) message = body.message;
    } catch {
      // La respuesta puede no contener JSON.
    }
    throw new ApiError(response.status, message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function httpGet<T>(path: `/${string}`, signal?: AbortSignal): Promise<T> {
  return request<T>(path, {
    method: 'GET',
    ...(signal ? { signal } : {}),
  });
}

export async function httpPost<T>(path: `/${string}`, body?: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
