// Revoke an agent's key. Its proposals stay in history.
//   npm run agent:revoke -- --name googlyiq
import { eq } from "drizzle-orm";
import { schema } from "../src/db";
import { args, db, done, fail } from "./cli";

const { name } = args();
if (!name) fail("Usage: npm run agent:revoke -- --name <name>");

const updated = await db()
  .update(schema.agents)
  .set({ revokedAt: new Date() })
  .where(eq(schema.agents.name, name))
  .returning({ id: schema.agents.id });

if (updated.length === 0) fail(`No agent named "${name}".`);
console.log(`Revoked key for "${name}". Issue a new one with agent:create --rotate.`);
await done();
