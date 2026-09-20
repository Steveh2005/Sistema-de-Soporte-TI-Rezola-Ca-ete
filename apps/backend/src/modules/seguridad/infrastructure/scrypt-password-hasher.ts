import { Injectable } from '@nestjs/common';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const N = 32768;
const R = 8;
const P = 1;
const SALT_BYTES = 16;
const KEY_BYTES = 32;
const MAX_MEMORY = 64 * 1024 * 1024;

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_BYTES, { N, r: R, p: P, maxmem: MAX_MEMORY }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

@Injectable()
export class ScryptPasswordHasher {
  private readonly dummyHashPromise = this.hash('dummy-password-for-timing-only');

  async hash(password: string): Promise<string> {
    if (password.length < 12 || password.length > 128) {
      throw new Error('La contraseña debe tener entre 12 y 128 caracteres.');
    }
    const salt = randomBytes(SALT_BYTES);
    const key = await derive(password, salt);
    return `$scrypt$v=1$N=${N}$r=${R}$p=${P}$dk=${KEY_BYTES}$${salt.toString('base64url')}$${key.toString('base64url')}`;
  }

  async verify(password: string, encoded: string): Promise<boolean> {
    try {
      const parts = encoded.split('$');
      if (
        parts.length !== 9 ||
        parts[1] !== 'scrypt' ||
        parts[2] !== 'v=1' ||
        parts[3] !== `N=${N}` ||
        parts[4] !== `r=${R}` ||
        parts[5] !== `p=${P}` ||
        parts[6] !== `dk=${KEY_BYTES}`
      ) {
        return false;
      }
      const salt = Buffer.from(parts[7] ?? '', 'base64url');
      const expected = Buffer.from(parts[8] ?? '', 'base64url');
      if (salt.length !== SALT_BYTES || expected.length !== KEY_BYTES) return false;
      const actual = await derive(password, salt);
      return timingSafeEqual(actual, expected);
    } catch {
      return false;
    }
  }

  async verifyDummy(password: string): Promise<void> {
    await this.verify(password, await this.dummyHashPromise);
  }
}
