// Neon's copied connection string includes channel_binding=require. The
// postgres.js driver forwards unknown params to the server, which rejects
// this one, so drop it. TLS still applies through sslmode=require.
export function normalizeDatabaseUrl(raw: string): string {
  const url = new URL(raw);
  url.searchParams.delete("channel_binding");
  return url.toString();
}

// prepare: false keeps queries working through Neon's pooled (-pooler)
// endpoint as well as the direct one.
export const clientOptions = { prepare: false } as const;
