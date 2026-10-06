import { createHash } from 'node:crypto';
import {
  canonicalMigrationChecksum,
  migrationChecksumMatches,
} from '../../../database/scripts/migrate/checksum.mjs';
import { describe, expect, it } from 'vitest';

describe('checksum de migrations', () => {
  it('canoniza LF y CRLF sin tolerar cambios de contenido', () => {
    const lf = Buffer.from('SELECT 1;\nGO\n', 'utf8');
    const crlf = Buffer.from('SELECT 1;\r\nGO\r\n', 'utf8');
    const changed = Buffer.from('SELECT 2;\nGO\n', 'utf8');

    expect(canonicalMigrationChecksum(lf)).toEqual(canonicalMigrationChecksum(crlf));
    expect(canonicalMigrationChecksum(lf)).not.toEqual(canonicalMigrationChecksum(changed));
  });

  it('acepta equivalencia histórica LF/CRLF y rechaza contenido distinto', () => {
    const lf = Buffer.from('SELECT 1;\n', 'utf8');
    const crlf = Buffer.from('SELECT 1;\r\n', 'utf8');
    const changed = Buffer.from('SELECT 2;\n', 'utf8');
    const legacyCrlf = createHash('sha256').update(crlf).digest();
    const canonicalLf = canonicalMigrationChecksum(lf);

    expect(migrationChecksumMatches(legacyCrlf, lf)).toBe(true);
    expect(migrationChecksumMatches(canonicalLf, crlf)).toBe(true);
    expect(migrationChecksumMatches(canonicalLf, changed)).toBe(false);
  });
});
