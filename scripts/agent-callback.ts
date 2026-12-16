// Set or clear the URL Signoff POSTs decisions to.
//   npm run agent:callback -- --name googlyiq --callback https://example.com/signoff
//   npm run agent:callback -- --name googlyiq --callback none
import { eq } from "drizzle-orm";
import { schema } from "../src/db";
import { args, db, done, fail } from "./cli";

const { name, callback } = args();
if (!name || !callback) fail("Usage: npm run agent:callback -- --name <name> --callback <url|none>");

let url: string | null = null;
if (callback !== "none") {
  let parsed: URL;
  try {
    parsed = new URL(callback);
  } catch {
    fail("--callback must be a URL, or none.");
  }
  const local = ["localhost", "127.0.0.1"].includes(parsed.hostname);
  if (parsed.protocol !== "https:" && !(local && parsed.protocol === "http:")) {
    fail("--callback must be https (http is allowed for localhost only).");
  }
  url = parsed.toString();
}

const updated = await db()
  .update(schema.agents)
  .set({ callbackUrl: url })
  .where(eq(schema.agents.name, name))
  .returning({ id: schema.agents.id });
if (updated.length === 0) fail(`No agent named "${name}".`);
console.log(url ? `Decisions for "${name}" will be POSTed to ${url}` : `Webhook cleared for "${name}". It will poll.`);
await done();
