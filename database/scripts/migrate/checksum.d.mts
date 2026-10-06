export function canonicalMigrationChecksum(bytes: Uint8Array): Buffer;
export function migrationChecksumCandidates(bytes: Uint8Array): Buffer[];
export function migrationChecksumMatches(recordedChecksum: Uint8Array, bytes: Uint8Array): boolean;
