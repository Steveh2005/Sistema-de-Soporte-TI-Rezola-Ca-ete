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

async function renovarCsrfTrasRechazo(): Promise<boolean> {
  const response = await fetch(`${baseUrl}/api/v1/auth/csrf`, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) return false;
  const body = (await response.json()) as { csrfToken?: string };
  if (!body.csrfToken) return false;
  csrfToken = body.csrfToken;
  return true;
}

async function request<T>(path: `/${string}`, init: RequestInit, reintentada = false): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    credentials: 'same-origin',
    ...init,
    headers: { Accept: 'application/json', ...init.headers },
  });
  if (
    response.status === 401 &&
    !reintentada &&
    init.method !== 'GET' &&
    (await response.clone().json().catch(() => ({} as { message?: string }))).message ===
      'Token CSRF inválido.' &&
    (await renovarCsrfTrasRechazo())
  ) {
    const headers = new Headers(init.headers);
    headers.set('X-CSRF-Token', csrfToken!);
    return request<T>(path, { ...init, headers }, true);
  }
  if (!response.ok) {
    let message = `La solicitud falló con HTTP ${response.status}.`;
    let code: string | undefined;
    try {
      const body = (await response.json()) as {
        message?: string | string[];
        code?: string;
        error?: { message?: string; code?: string };
      };
      const apiError = typeof body.error === 'object' && body.error !== null ? body.error : body;
      const apiMessage = apiError.message;
      if (typeof apiMessage === 'string') message = apiMessage;
      else if (Array.isArray(apiMessage) && apiMessage.length) message = apiMessage.join(' ');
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

export async function httpDelete<T>(path: `/${string}`): Promise<T> {
  return request<T>(path, {
    method: 'DELETE',
    headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : {},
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
