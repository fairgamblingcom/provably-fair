// Plays real HMAC rounds of Shuffle Plinko and tests the results against the exact chances. Run: node shuffle/audits/plinko/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { enumerate, multiplier, result } from "../../../provably-fair/plinko.mjs";
import { writeSimulationChart } from "../../../../simulation-chart.mjs";

// A run without an argument writes its files and draws the charts. A run with an argument only prints its result,
// so a short test run never replaces the full result on file.
const keep = process.argv.length <= 2;
const save = (file, text) => { if (keep) writeFileSync(file, text); };
process.on("exit", (code) => {
  if (keep) writeSimulationChart(new URL("simulation.json", import.meta.url));
  // The rounds are random, so the test fails in a small share of runs even when everything is right.
  if (code) console.log("A single failed run can be chance. A real fault fails on every run: run it again.");
});

const rounds = Number(process.argv[2] ?? 10_000_000);

// Simulation: real HMAC rounds with a fresh random server seed, 64 hex characters as Shuffle describes its own,
// for every 1,000 nonces from 0 to 999. Every round draws 16 floats. The first n of them are the path on a board with
// n rows, so one round counts for all nine boards.
// Pass or fail is one chi-squared test: how often each of the 16 rows went right, against one half. The 16 rows use
// different floats, so their statistics add up. The return of three settings is reported, not tested.
const started = Date.now();
const right = new Uint32Array(16);
const reported = [{ risk: "low", rows: 8 }, { risk: "medium", rows: 12 }, { risk: "high", rows: 16 }];
const returned = reported.map(() => 0);
let serverSeed = "";
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const convergence = [];
let referencePaid = 0;
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { path } = result(serverSeed, "fg-simulation", n % 1000, { rows: 16 });
  path.forEach((step, row) => (right[row] += step));
  reported.forEach((setting, i) => {
    let bucket = 0;
    for (let row = 0; row < setting.rows; row++) bucket += path[row];
    returned[i] += multiplier(setting, bucket);
    if (i === 1) referencePaid += multiplier(setting, bucket);
  });
  if (n + 1 === checkpoints[convergence.length]) convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
}
let chi2 = 0;
for (const count of right) chi2 += (count - rounds / 2) ** 2 / (rounds / 2) + (rounds - count - rounds / 2) ** 2 / (rounds / 2);
const df = 16;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const sigmaSetting = enumerate(reported[1]);
const sigma = Math.sqrt(sigmaSetting.buckets.reduce((sum, b) => sum + b.chance * b.multiplier ** 2, 0) - sigmaSetting.rtp ** 2);
save(
  new URL("simulation.json", import.meta.url),
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      shareRightByRow: [...right].map((count) => count / rounds),
      settings: reported.map((setting, i) => ({ ...setting, rtp: returned[i] / rounds, exactRtp: enumerate(setting).rtp })),
      convergence: { setting: "Medium risk, 12 rows", exactRtp: enumerate(reported[1]).rtp, sigma, sigmaSource: "exact", points: convergence },
      counts: {
        outcomes: Array.from({ length: 16 }, (_, row) => [`row ${row + 1} right`, `row ${row + 1} left`]).flat(),
        observed: [...right].flatMap((count) => [count, rounds - count]),
        expected: Array.from({ length: 32 }, () => rounds / 2),
      },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
