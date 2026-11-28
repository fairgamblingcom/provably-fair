// Plays real HMAC rounds of Shuffle Limbo and tests the results against the exact chances. Run: node shuffle/audits/limbo/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { enumerate, result, winningInputs } from "../../../provably-fair/limbo.mjs";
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
const INPUTS = 2 ** 32;

// Simulation: real HMAC rounds with a fresh random server seed, 64 hex characters as Shuffle describes its own,
// for every 1,000 nonces from 0 to 999.
// Pass or fail is one chi-squared test of the results against the exact counts of floats: one bin for the results
// below 1, one bin for every result from 1.00 to 9.99 and one bin for 10.00 and above.
const started = Date.now();
const BINS = 902;
const seen = new Uint32Array(BINS);
const reported = [1.01, 2, 10, 100];
const won = reported.map(() => 0);
let serverSeed = "";
const reference = enumerate({ target: 2 });
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const convergence = [];
let referencePaid = 0;
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { multiplier } = result(serverSeed, "fg-simulation", n % 1000);
  const hundredths = Math.round(multiplier * 100);
  seen[hundredths < 100 ? 0 : hundredths >= 1000 ? BINS - 1 : hundredths - 99] += 1;
  reported.forEach((target, i) => (won[i] += multiplier >= target ? 1 : 0));
  if (multiplier >= 2) referencePaid += 2;
  if (n + 1 === checkpoints[convergence.length]) convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
}
const atLeast = (hundredths) => winningInputs({ target: hundredths / 100 });
let chi2 = 0;
const expectedCounts = [];
for (let bin = 0; bin < BINS; bin++) {
  const inputs = bin === 0 ? INPUTS - atLeast(100) : bin === BINS - 1 ? atLeast(1000) : atLeast(bin + 99) - atLeast(bin + 100);
  const expected = (rounds * inputs) / INPUTS;
  expectedCounts.push(expected);
  chi2 += (seen[bin] - expected) ** 2 / expected;
}
const df = BINS - 1;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const sigma = reference.target * Math.sqrt(reference.chance * (1 - reference.chance));
save(
  new URL("simulation.json", import.meta.url),
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      resultsBelowOne: seen[0],
      targets: reported.map((target, i) => ({ target, wins: won[i], winRate: won[i] / rounds, rtp: (won[i] / rounds) * target, exactRtp: enumerate({ target }).rtp })),
      convergence: { setting: "Target 2.00x", exactRtp: reference.rtp, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes: ["below 1.00", ...Array.from({ length: BINS - 2 }, (_, i) => ((i + 100) / 100).toFixed(2)), "10.00 and above"], observed: Array.from(seen), expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
