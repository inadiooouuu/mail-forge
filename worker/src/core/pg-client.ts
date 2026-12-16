import { Client } from 'pg'

export async function withPgClient<A>(connectionString: string, fn: (client: Client) => Promise<A>): Promise<A> {
  const client = new Client({ connectionString })
  await client.connect()
  try {
    return await fn(client)
  } finally {
    await client.end().catch(() => undefined)
  }
}

export function translateSqliteToPg(rawSql: string): string {
  let idx = 0
  let sql = rawSql
    .replace(/`/g, '"')
    .replace(/\s+COLLATE\s+NOCASE/gi, '')
    .replace(/INSERT\s+OR\s+IGNORE\s+INTO/gi, 'INSERT INTO')

  if (/INSERT\s+OR\s+IGNORE\s+INTO/i.test(rawSql) && !/ON\s+CONFLICT/i.test(sql)) {
    sql = `${sql.replace(/;\s*$/, '')} ON CONFLICT DO NOTHING`
  }

  // SQLite Drizzle sends VALUES (null, ...) for auto-increment PKs; Postgres identity columns need DEFAULT.
  sql = sql.replace(/\bvalues\s*\(\s*null\s*,/gi, 'values (DEFAULT,')

  sql = sql.replace(/\?/g, () => `$${++idx}`)
  return sql
}
