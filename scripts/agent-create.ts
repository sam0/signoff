// Create an agent and print its API key once. Only the hash is stored.
//   npm run agent:create -- --name googlyiq [--callback https://...]
// To issue a fresh key for an existing agent (old key stops working):
//   npm run agent:create -- --name googlyiq --rotate
import { eq } from "drizzle-orm";
import { schema } from "../src/db";
import { generateApiKey, hashApiKey } from "../src/lib/keys";
import { args, db, done, fail } from "./cli";

const { name, callback, rotate } = args();
if (!name || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(name)) {
  fail("Usage: npm run agent:create -- --name <lowercase-name> [--callback <url>] [--rotate]");
}
if (callback !== undefined && !/^https?:\/\//.test(callback)) {
  fail("--callback must be an http(s) URL.");
}

const key = generateApiKey();
const apiKeyHash = hashApiKey(key);

const [existing] = await db()
  .select()
  .from(schema.agents)
  .where(eq(schema.agents.name, name))
  .limit(1);

if (existing && !rotate) {
  fail(`Agent "${name}" already exists. Pass --rotate to issue a new key.`);
}

if (existing) {
  await db()
    .update(schema.agents)
    .set({ apiKeyHash, revokedAt: null, ...(callback ? { callbackUrl: callback } : {}) })
    .where(eq(schema.agents.id, existing.id));
  console.log(`Rotated key for "${name}". The old key no longer works.`);
} else {
  await db()
    .insert(schema.agents)
    .values({ name, apiKeyHash, callbackUrl: callback ?? null });
  console.log(`Created agent "${name}".`);
}

console.log(`\nAPI key (shown once, store it in the agent's secrets):\n\n  ${key}\n`);
await done();
