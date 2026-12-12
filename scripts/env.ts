import { existsSync } from "node:fs";

// Next.js loads .env on its own; standalone scripts need a nudge.
if (existsSync(".env")) process.loadEnvFile(".env");
