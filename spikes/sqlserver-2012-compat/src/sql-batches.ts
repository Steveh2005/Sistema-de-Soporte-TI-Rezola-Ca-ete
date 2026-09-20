export function splitSqlBatches(sql: string): readonly string[] {
  return sql
    .split(/^\s*GO\s*;?\s*$/gim)
    .map((batch) => batch.trim())
    .filter((batch) => batch.length > 0);
}

