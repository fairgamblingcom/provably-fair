// Stake Roulette, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/roulette/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { POCKETS, enumerate, inputsPerIndex, payout, result } from "../../../provably-fair/roulette.mjs";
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

// Simulation: real HMAC rounds and a fresh random server seed every 1,000 nonces. Pass or fail is one chi-squared
// test: the pocket against its exact input counts. The return of four fields is reported, not tested.
const started = Date.now();
const seen = new Uint32Array(POCKETS);
const reported = ["colorRed", "range0112", "row1", "number17"];
const returned = reported.map(() => 0);
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { pocket } = result(serverSeed, "fg-simulation", (n % 1000) + 1);
  seen[pocket] += 1;
  reported.forEach((field, i) => (returned[i] += payout(pocket, [{ field, amount: 1 }])));
  referencePaid += payout(pocket, [{ field: "colorRed", amount: 1 }]);
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const inputs = inputsPerIndex(POCKETS);
const expectedCounts = [];
let chi2 = 0;
seen.forEach((count, pocket) => {
  const expected = (rounds * Number(inputs[pocket])) / 2 ** 32;
  chi2 += (count - expected) ** 2 / expected;
  expectedCounts.push(expected);
});
const df = POCKETS - 1;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExactRtp = enumerate("colorRed").rtp;
const referenceSigma = Math.sqrt(referenceExactRtp * (2 - referenceExactRtp));
save(
  `${here}simulation.json`,
  JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, fields: reported.map((field, i) => ({ field, rtp: returned[i] / rounds, exactRtp: enumerate(field).rtp })), convergence: { setting: "Red", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { outcomes: Array.from({ length: POCKETS }, (_, pocket) => String(pocket)), observed: Array.from(seen), expected: expectedCounts } }, null, 2) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
