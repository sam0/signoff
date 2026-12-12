import { asc } from "drizzle-orm";
import { schema } from "../src/db";
import { db, done } from "./cli";

const rows = await db().select().from(schema.agents).orderBy(asc(schema.agents.createdAt));
if (rows.length === 0) console.log("No agents yet.");
for (const a of rows) {
  const state = a.revokedAt ? `revoked ${a.revokedAt.toISOString()}` : "active";
  console.log(`${a.name}  ${state}  callback=${a.callbackUrl ?? "-"}`);
}
await done();
