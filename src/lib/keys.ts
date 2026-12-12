import { createHash, randomBytes } from "node:crypto";

const PREFIX = "so_";

// 32 random bytes is plenty of entropy, so a fast hash (SHA-256) is the right
// tool here. Slow password hashes like bcrypt exist for low-entropy secrets.
export function generateApiKey(): string {
  return PREFIX + randomBytes(32).toString("base64url");
}

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key, "utf8").digest("hex");
}

export function looksLikeApiKey(value: string): boolean {
  return value.startsWith(PREFIX) && value.length > PREFIX.length + 20;
}
