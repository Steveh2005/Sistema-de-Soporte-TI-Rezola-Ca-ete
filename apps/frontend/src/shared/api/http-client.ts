export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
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
    let code: string | undefined;
    try {
      const body = (await response.json()) as {
        message?: string;
        code?: string;
        error?: { message?: string; code?: string };
      };
      const apiError = body.error ?? body;
      if (apiError.message) message = apiError.message;
      code = apiError.code;
    } catch {
      // La respuesta puede no contener JSON.
    }
    throw new ApiError(response.status, message, code);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function httpPatch<T>(path: `/${string}`, body: unknown): Promise<T> {
  return request<T>(path, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
    },
    body: JSON.stringify(body),
  });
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

export async function httpPut<T>(path: `/${string}`, body: unknown): Promise<T> {
  return request<T>(path, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
    },
    body: JSON.stringify(body),
  });
}

export async function httpPostForm<T>(path: `/${string}`, body: FormData): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : {},
    body,
  });
}

export async function httpPatchForm<T>(path: `/${string}`, body: FormData): Promise<T> {
  return request<T>(path, {
    method: 'PATCH',
    headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : {},
    body,
  });
}
