// Simulates real HMAC rolls, tests them with one chi-squared test and tracks the RTP of Roll Under 50.00, writes simulation.json. Usage: node gamdom/audits/dice/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { UNIFORM_MAX } from "../../../provably-fair/core.mjs";
import { VALUES, enumerate, multiplier, result, settingOf, wins } from "../../../provably-fair/dice.mjs";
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

const audit = fileURLToPath(new URL("../", import.meta.url));
const rounds = Number(process.argv[2] ?? 10_000_000);

// Real HMAC rolls with a fresh random server seed, 64 hex characters as Gamdom's own, for every 1,000 nonces. Pass
// or fail is one chi-squared test of the rolls in 10,000 bins of 100,000 values against the exact chances: bin 0
// holds roll 0, which has 1,001 of the 10^12 + 1 accepted values.
const BINS = 10_000;
const perBin = VALUES / BINS;
const started = Date.now();
const binned = new Uint32Array(BINS);
let serverSeed = "";
let steps = 0;
// Reference setting for the convergence curve: Roll Under 50.00, the payout of every round of the loop below summed.
const CHECKPOINTS = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const reference = settingOf("under", 5000);
let paid = 0;
let next = 0;
const convergence = [];
const sigmaOf = (e) => e.multiplier * Math.sqrt(e.chance * (1 - e.chance));
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const r = result(serverSeed, "fg-simulation", (n % 1000) + 1);
  binned[Math.floor(r.rollResult / perBin)] += 1;
  if (r.step > 1) steps += 1;
  if (wins(r.rollResult, reference)) paid += multiplier(reference);
  if (n + 1 === CHECKPOINTS[next]) {
    convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
    next += 1;
  }
}
let chi2 = 0;
const expectedCounts = [];
for (let b = 0; b < BINS; b++) {
  const expected = (rounds * (perBin * 1000 + (b === 0 ? 1 : 0))) / (UNIFORM_MAX + 1);
  expectedCounts.push(expected);
  chi2 += (binned[b] - expected) ** 2 / expected;
}
// With 9,999 degrees of freedom chi-squared is close to normal: z = (chi2 - df) / sqrt(2 df).
const df = BINS - 1;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const skipped = { observed: steps / rounds, exact: 1 - (UNIFORM_MAX + 1) / 16 ** 10 };
save(
  `${audit}05-simulation/simulation.json`,
  JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, firstValueAbove1e12: skipped, convergence: { setting: "Roll Under 50.00", exactRtp: enumerate(reference).rtp, sigma: sigmaOf(enumerate(reference)), sigmaSource: "exact", points: convergence }, counts: { observed: Array.from(binned), expected: expectedCounts } }, null, 2) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
