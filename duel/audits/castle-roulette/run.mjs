// Runs the whole Duel Castle Roulette audit, one script after the other, and fails if any of them fails. The arguments go to the simulation. Usage: node duel/audits/castle-roulette/run.mjs [rounds]
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scripts = [
  ["02-rng/verify.mjs", []],
  ["04-rtp-payouts/rtp.mjs", []],
  ["05-simulation/simulate.mjs", process.argv.slice(2)],
];
let failed = 0;
for (const [script, args] of scripts) {
  const run = spawnSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url)), ...args], { stdio: "inherit" });
  if (run.status !== 0) failed += 1;
}
process.exit(failed ? 1 : 0);
