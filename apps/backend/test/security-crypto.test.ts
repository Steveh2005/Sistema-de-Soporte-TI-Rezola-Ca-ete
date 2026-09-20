import { describe, expect, it } from 'vitest';
import { ScryptPasswordHasher } from '../src/modules/seguridad/infrastructure/scrypt-password-hasher';
import { SecurityTokenService } from '../src/modules/seguridad/infrastructure/security-token.service';

describe('seguridad criptográfica', () => {
  it('genera y verifica el formato scrypt aprobado', async () => {
    const hasher = new ScryptPasswordHasher();
    const encoded = await hasher.hash('password-de-prueba-seguro');
    expect(encoded).toMatch(/^\$scrypt\$v=1\$N=32768\$r=8\$p=1\$dk=32\$/);
    await expect(hasher.verify('password-de-prueba-seguro', encoded)).resolves.toBe(true);
    await expect(hasher.verify('password-incorrecto', encoded)).resolves.toBe(false);
  });

  it('genera tokens de sesión y CSRF con 32 bytes', () => {
    const tokens = new SecurityTokenService();
    const session = tokens.newSession(new Date('2026-09-20T00:00:00Z'));
    expect(Buffer.from(session.token, 'base64url')).toHaveLength(32);
    expect(session.tokenHash).toHaveLength(32);
    expect(tokens.hashSessionToken(session.token)).toEqual(session.tokenHash);
    const csrf = tokens.newCsrfToken();
    expect(Buffer.from(csrf, 'base64url')).toHaveLength(32);
    expect(tokens.equalCsrf(csrf, csrf)).toBe(true);
  });
});
