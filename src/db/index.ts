import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { clientOptions, normalizeDatabaseUrl } from "./url";

type Db = PostgresJsDatabase<typeof schema>;

// One connection pool per process. In dev, Next.js reloads modules on every
// change, so the pool is kept on globalThis to avoid leaking connections.
const globalForDb = globalThis as unknown as { signoffDb?: Db };

export function getDb(): Db {
  if (globalForDb.signoffDb) return globalForDb.signoffDb;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = postgres(normalizeDatabaseUrl(url), { ...clientOptions, max: 5 });
  globalForDb.signoffDb = drizzle(client, { schema });
  return globalForDb.signoffDb;
}

export { schema };
