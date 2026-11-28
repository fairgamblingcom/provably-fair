// Runs the whole Rainbet Rock Paper Scissors audit in order: 02-rng/verify.mjs, 04-rtp-payouts/rtp.mjs, 05-simulation/simulate.mjs.
// Usage: node rainbet/audits/rock-paper-scissors/run.mjs [rounds]
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const steps = [["02-rng/verify.mjs"], ["04-rtp-payouts/rtp.mjs"], ["05-simulation/simulate.mjs", ...process.argv.slice(2, 3)]];
let failed = false;
for (const [script, ...args] of steps) {
  const { status } = spawnSync(process.execPath, [here + script, ...args], { stdio: "inherit" });
  if (status !== 0) failed = true;
}
if (failed) process.exit(1);
