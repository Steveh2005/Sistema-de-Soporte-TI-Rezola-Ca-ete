import { httpGet, httpPost, setCsrfToken } from '../../../shared/api/http-client';
import type { CurrentSession, LoginInput } from '../types/auth';

export async function refreshCsrf(): Promise<void> {
  const result = await httpGet<{ csrfToken: string }>('/api/v1/auth/csrf');
  setCsrfToken(result.csrfToken);
}

export async function login(input: LoginInput): Promise<CurrentSession> {
  const session = await httpPost<CurrentSession>('/api/v1/auth/login', input);
  await refreshCsrf();
  return session;
}

export function currentSession(signal?: AbortSignal): Promise<CurrentSession> {
  return httpGet<CurrentSession>('/api/v1/auth/me', signal);
}

export async function logout(): Promise<void> {
  await httpPost<void>('/api/v1/auth/logout');
  await refreshCsrf();
}
