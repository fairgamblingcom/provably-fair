// Runs the Shuffle Stonks audit: 02-rng/verify.mjs.
// Usage: node shuffle/audits/stonks/run.mjs
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const { status } = spawnSync(process.execPath, [fileURLToPath(new URL("02-rng/verify.mjs", import.meta.url))], { stdio: "inherit" });
process.exit(status === 0 ? 0 : 1);
