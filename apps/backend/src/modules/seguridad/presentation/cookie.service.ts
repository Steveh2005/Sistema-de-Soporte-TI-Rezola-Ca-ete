import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import type { Environment } from '../../../config/environment';

export const SESSION_COOKIE = 'rezola_session';
export const CSRF_COOKIE = 'rezola_csrf';

function parseCookies(request: Request): Record<string, string> {
  const result: Record<string, string> = {};
  for (const pair of (request.headers.cookie ?? '').split(';')) {
    const separator = pair.indexOf('=');
    if (separator < 0) continue;
    const key = pair.slice(0, separator).trim();
    const value = pair.slice(separator + 1).trim();
    if (key) result[key] = decodeURIComponent(value);
  }
  return result;
}

@Injectable()
export class CookieService {
  constructor(private readonly config: ConfigService<Environment, true>) {}

  sessionToken(request: Request): string | undefined {
    return parseCookies(request)[SESSION_COOKIE];
  }

  csrfToken(request: Request): string | undefined {
    return parseCookies(request)[CSRF_COOKIE];
  }

  setSession(response: Response, token: string): void {
    response.cookie(SESSION_COOKIE, token, {
      ...this.baseOptions(true),
      maxAge: 12 * 60 * 60 * 1000,
    });
  }

  clearSession(response: Response): void {
    response.clearCookie(SESSION_COOKIE, this.baseOptions(true));
  }

  setCsrf(response: Response, token: string): void {
    response.cookie(CSRF_COOKIE, token, this.baseOptions(false));
  }

  private baseOptions(httpOnly: boolean): CookieOptions {
    return {
      httpOnly,
      sameSite: 'lax',
      secure: this.config.get('NODE_ENV', { infer: true }) === 'production',
      path: '/',
    };
  }
}
