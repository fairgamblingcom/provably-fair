// Runs the whole Duel Crash audit, one script after the other, and fails if any of them fails. Usage: node duel/audits/crash/run.mjs
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scripts = [
  ["02-rng/verify.mjs", []],
  ["04-rtp-payouts/rtp.mjs", []],
  ["05-simulation/simulate.mjs", []],
];
let failed = 0;
for (const [script, args] of scripts) {
  const run = spawnSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url)), ...args], { stdio: "inherit" });
  if (run.status !== 0) failed += 1;
}
process.exit(failed ? 1 : 0);
