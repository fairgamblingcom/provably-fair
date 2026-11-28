// Stake Keno, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/keno/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DRAWS, PAYOUTS, SQUARES, enumerate, hits, inputsPerIndex, result } from "../../../provably-fair/keno.mjs";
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
// test: the index of every draw against its exact input counts. The 10 draws of a round use different floats, so
// their statistics add up. The return per setting is reported, not tested.
const started = Date.now();
const reported = [
  { risk: "classic", picks: [1] },
  { risk: "low", picks: [1, 2, 3] },
  { risk: "medium", picks: [5, 10, 15, 20, 25] },
  { risk: "high", picks: [31, 32, 33, 34, 35, 36, 37, 38, 39, 40] },
  { risk: "classic", picks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
];
const returned = reported.map(() => 0);
const seen = Array.from({ length: DRAWS }, (_, j) => new Uint32Array(SQUARES - j));
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
const referenceIndex = 4;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const round = result(serverSeed, "fg-simulation", (n % 1000) + 1);
  round.draws.forEach((d, j) => (seen[j][d.index] += 1));
  reported.forEach((r, i) => {
    const paid = PAYOUTS[r.risk][r.picks.length][hits(round.drawn, r.picks)];
    returned[i] += paid;
    if (i === referenceIndex) referencePaid += paid;
  });
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const observedCounts = [];
const expectedCounts = [];
let chi2 = 0;
let df = 0;
seen.forEach((counts, j) => {
  const inputs = inputsPerIndex(SQUARES - j);
  counts.forEach((count, index) => {
    const expected = (rounds * Number(inputs[index])) / 2 ** 32;
    chi2 += (count - expected) ** 2 / expected;
    observedCounts.push(count);
    expectedCounts.push(expected);
  });
  df += counts.length - 1;
});
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const simulated = reported.map((r, i) => ({ ...r, rtp: returned[i] / rounds, expectedRtp: enumerate({ risk: r.risk, picks: r.picks.length }).rtp }));
const referenceExactRtp = enumerate({ risk: reported[referenceIndex].risk, picks: reported[referenceIndex].picks.length }).rtp;
const referenceSigma = Math.sqrt(enumerate({ risk: reported[referenceIndex].risk, picks: reported[referenceIndex].picks.length }).byHits.reduce((s, m) => s + m.chance * m.multiplier ** 2, 0) - referenceExactRtp ** 2);
save(
  `${here}simulation.json`,
  JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, settings: simulated, convergence: { setting: "Classic risk, 10 picks", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { observed: observedCounts, expected: expectedCounts } }, null, 2) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
