// Stake Packs, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/packs/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CARDS_PER_PACK, GROUPS, enumerate, result } from "../../../provably-fair/packs.mjs";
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

// The exact chances of step 2, recomputed here.
const exact = enumerate();

// Simulation: real HMAC rounds and a fresh random server seed every 1,000 nonces. Pass or fail is one chi-squared
// test: the multiplier of each of the five cards, sorted into the 14 lowest multipliers and one class for all higher
// ones, against the exact input counts. The five cards of a pack use different floats, so their statistics add up.
// The return is reported, not tested.
const started = Date.now();
const CLASSES = 15;
const classOf = new Map(GROUPS.map(([multiplier], i) => [multiplier, Math.min(i, CLASSES - 1)]));
const expectedShare = Array.from({ length: CLASSES }, () => 0);
exact.multipliers.forEach((m, i) => (expectedShare[Math.min(i, CLASSES - 1)] += m.inputs / 2 ** 32));
const seen = Array.from({ length: CARDS_PER_PACK }, () => new Uint32Array(CLASSES));
let returned = 0;
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const round = result(serverSeed, "fg-simulation", (n % 1000) + 1);
  round.multipliers.forEach((multiplier, position) => (seen[position][classOf.get(multiplier)] += 1));
  returned += round.multiplier;
  referencePaid += round.multiplier;
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const expectedCounts = [];
let chi2 = 0;
for (const counts of seen) {
  counts.forEach((count, index) => {
    const expected = rounds * expectedShare[index];
    chi2 += (count - expected) ** 2 / expected;
    expectedCounts.push(expected);
  });
}
const df = CARDS_PER_PACK * (CLASSES - 1);
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExactRtp = exact.rtp;
const referenceSigma = Math.sqrt(CARDS_PER_PACK * (exact.multipliers.reduce((s, m) => s + m.chance * m.multiplier ** 2, 0) - exact.expectedPerCard ** 2));
save(`${here}simulation.json`, JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, rtp: returned / rounds, exactRtp: exact.rtp, convergence: { setting: "Standard pack", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { observed: seen.flatMap((counts) => Array.from(counts)), expected: expectedCounts } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
