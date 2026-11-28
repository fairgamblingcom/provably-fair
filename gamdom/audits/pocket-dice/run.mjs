// Runs the Gamdom Pocket Dice audit in order: 02-rng/verify.mjs, 04-rtp-payouts/rtp.mjs, 05-simulation/simulate.mjs. Fails if any step fails. Usage: node gamdom/audits/pocket-dice/run.mjs [rounds]
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(new URL(".", import.meta.url));
const steps = [["02-rng/verify.mjs"], ["04-rtp-payouts/rtp.mjs"], ["05-simulation/simulate.mjs", ...process.argv.slice(2)]];
let failed = 0;
for (const [script, ...args] of steps) {
  const { status } = spawnSync(process.execPath, [audit + script, ...args], { stdio: "inherit" });
  if (status !== 0) failed += 1;
}
process.exit(failed ? 1 : 0);
