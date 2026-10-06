import { createHash } from 'node:crypto';

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest();
}

function withCanonicalLf(bytes) {
  const normalized = [];
  for (let index = 0; index < bytes.length; index += 1) {
    if (bytes[index] === 13 && bytes[index + 1] === 10) continue;
    normalized.push(bytes[index]);
  }
  return Buffer.from(normalized);
}

function withLegacyCrlf(bytes) {
  const normalized = [];
  for (let index = 0; index < bytes.length; index += 1) {
    if (bytes[index] === 10 && bytes[index - 1] !== 13) normalized.push(13);
    normalized.push(bytes[index]);
  }
  return Buffer.from(normalized);
}

export function canonicalMigrationChecksum(bytes) {
  return sha256(withCanonicalLf(bytes));
}

export function migrationChecksumCandidates(bytes) {
  return [sha256(bytes), canonicalMigrationChecksum(bytes), sha256(withLegacyCrlf(bytes))];
}

export function migrationChecksumMatches(recordedChecksum, bytes) {
  const recorded = Buffer.from(recordedChecksum);
  return migrationChecksumCandidates(bytes).some((candidate) => recorded.equals(candidate));
}
