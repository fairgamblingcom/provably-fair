// Runs the whole Shuffle Floor is Lava audit, one script per step: 02-rng/verify.mjs, 04-rtp-payouts/rtp.mjs and
// 05-simulation/simulate.mjs. Usage: node shuffle/audits/floor-is-lava/run.mjs [rounds]
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const steps = [["02-rng/verify.mjs"], ["04-rtp-payouts/rtp.mjs"], ["05-simulation/simulate.mjs", ...process.argv.slice(2)]];
let failed = 0;
for (const [script, ...args] of steps) {
  const { status } = spawnSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url)), ...args], { stdio: "inherit" });
  if (status !== 0) failed += 1;
}
process.exit(failed ? 1 : 0);
