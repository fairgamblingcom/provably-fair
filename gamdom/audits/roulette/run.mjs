// Runs the Gamdom Roulette audit in order: 02-rng/verify.mjs, 04-rtp-payouts/rtp.mjs. Fails if any step fails. Usage: node gamdom/audits/roulette/run.mjs
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(new URL(".", import.meta.url));
const steps = [["02-rng/verify.mjs"], ["04-rtp-payouts/rtp.mjs"]];
let failed = 0;
for (const [script, ...args] of steps) {
  const { status } = spawnSync(process.execPath, [audit + script, ...args], { stdio: "inherit" });
  if (status !== 0) failed += 1;
}
process.exit(failed ? 1 : 0);
