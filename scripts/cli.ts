import "./env";
import { parseArgs } from "node:util";
import { getDb } from "../src/db";

export function args() {
  return parseArgs({
    options: {
      name: { type: "string" },
      callback: { type: "string" },
      rotate: { type: "boolean", default: false },
    },
  }).values;
}

export function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

export const db = getDb;

export async function done(code = 0): Promise<never> {
  // postgres.js keeps the pool open; exit explicitly once the work is done.
  process.exit(code);
}
