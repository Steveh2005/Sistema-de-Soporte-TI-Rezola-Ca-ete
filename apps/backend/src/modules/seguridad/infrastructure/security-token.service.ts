import { Injectable } from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { NuevaSesion } from '../domain/seguridad.models';

@Injectable()
export class SecurityTokenService {
  newSession(now = new Date()): NuevaSesion {
    const bytes = randomBytes(32);
    return {
      token: bytes.toString('base64url'),
      tokenHash: createHash('sha256').update(bytes).digest(),
      expiracionAbsoluta: new Date(now.getTime() + 12 * 60 * 60 * 1000),
    };
  }

  hashSessionToken(token: string): Buffer {
    const bytes = Buffer.from(token, 'base64url');
    if (bytes.length !== 32) return createHash('sha256').update(randomBytes(32)).digest();
    return createHash('sha256').update(bytes).digest();
  }

  newCsrfToken(): string {
    return randomBytes(32).toString('base64url');
  }

  equalCsrf(cookie: string | undefined, header: string | undefined): boolean {
    if (!cookie || !header) return false;
    const left = Buffer.from(cookie, 'utf8');
    const right = Buffer.from(header, 'utf8');
    return left.length === right.length && timingSafeEqual(left, right);
  }
}
