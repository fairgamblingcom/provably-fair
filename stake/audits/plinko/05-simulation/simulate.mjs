// Stake Plinko, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/plinko/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PAYOUTS, enumerate, result } from "../../../provably-fair/plinko.mjs";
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

const here = fileURLToPath(new URL(".", import.meta.url));
const rounds = Number(process.argv[2] ?? 10_000_000);

// Simulation: real HMAC rounds with 16 rows and a fresh random server seed every 1,000 nonces. A round with
// fewer rows uses the first directions of the same round, so one round with 16 rows covers every setting.
// Pass or fail is one chi-squared test: the pattern of the first eight directions and the pattern of the last eight,
// 256 patterns each, every pattern with the chance 1/256. The two halves use different floats, so their statistics
// add up. The return per setting is reported, not tested.
const started = Date.now();
const reported = [
  { risk: "low", rows: 8 },
  { risk: "medium", rows: 9 },
  { risk: "medium", rows: 10 },
  { risk: "high", rows: 11 },
  { risk: "high", rows: 16 },
  { risk: "expert", rows: 16 },
];
const returned = reported.map(() => 0);
const patterns = [new Uint32Array(256), new Uint32Array(256)];
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
const referenceIndex = 2;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { path } = result(serverSeed, "fg-simulation", (n % 1000) + 1, { rows: 16 });
  patterns[0][parseInt(path.slice(0, 8).join(""), 2)] += 1;
  patterns[1][parseInt(path.slice(8).join(""), 2)] += 1;
  reported.forEach((r, i) => {
    let bin = 0;
    for (let j = 0; j < r.rows; j++) bin += path[j];
    returned[i] += PAYOUTS[r.risk][r.rows][bin];
    if (i === referenceIndex) referencePaid += PAYOUTS[r.risk][r.rows][bin];
  });
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
let chi2 = 0;
for (const counts of patterns) for (const seen of counts) chi2 += (seen - rounds / 256) ** 2 / (rounds / 256);
const df = 510;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const simulated = reported.map((r, i) => ({ ...r, rtp: returned[i] / rounds, exactRtp: enumerate(r).rtp }));
const referenceExactRtp = simulated[referenceIndex].exactRtp;
const referenceSigma = Math.sqrt(enumerate(reported[referenceIndex]).bins.reduce((s, m) => s + m.chance * m.multiplier ** 2, 0) - referenceExactRtp ** 2);
save(
  `${here}simulation.json`,
  JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, settings: simulated, convergence: { setting: "Medium risk, 10 rows", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { observed: patterns.flatMap((counts) => Array.from(counts)), expected: Array(512).fill(rounds / 256) } }, null, 2) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
