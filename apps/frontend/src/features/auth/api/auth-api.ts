import { httpGet, httpPost, setCsrfToken } from '../../../shared/api/http-client';
import type { CurrentSession, LoginInput } from '../types/auth';

function normalizePermissions(session: CurrentSession): CurrentSession {
  const aliases = session.permisos.flatMap((permission) =>
    permission.startsWith('soporte.fichas.pedido.')
      ? [permission, permission.replace('soporte.fichas.pedido.', 'soporte.fichas-pedido.')]
      : [permission],
  );
  return { ...session, permisos: [...new Set(aliases)] };
}

export async function refreshCsrf(): Promise<void> {
  const result = await httpGet<{ csrfToken: string }>('/api/v1/auth/csrf');
  setCsrfToken(result.csrfToken);
}

export async function login(input: LoginInput): Promise<CurrentSession> {
  const session = await httpPost<CurrentSession>('/api/v1/auth/login', input);
  await refreshCsrf();
  return normalizePermissions(session);
}

export async function currentSession(signal?: AbortSignal): Promise<CurrentSession> {
  return normalizePermissions(await httpGet<CurrentSession>('/api/v1/auth/me', signal));
}

export async function logout(): Promise<void> {
  await refreshCsrf();
  await httpPost<void>('/api/v1/auth/logout');
}

export async function changePassword(password: string): Promise<void> {
  await httpPost<void>('/api/v1/auth/cambio-password', { password });
}
