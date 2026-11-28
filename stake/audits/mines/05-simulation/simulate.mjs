// Stake Mines, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/mines/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TILES, enumerate, inputsPerIndex, mineChanceByTile, multiplier, result, wins } from "../../../provably-fair/mines.mjs";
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

// The exact chance of a mine on every tile with one mine, from step 2.
const chanceOneMine = mineChanceByTile(1);

// Simulation: real HMAC rounds with 24 mines and a fresh random server seed every 1,000 nonces. A round with
// fewer mines uses the first draws of the same round, so one round with 24 mines covers every setting.
// Pass or fail is one chi-squared test: the index of every draw against its exact input counts. The 24 draws of a
// round use different floats, so their statistics add up. The win rates per setting are reported, not tested.
const started = Date.now();
const reported = [
  { mines: 1, opened: [12] },
  { mines: 1, opened: Array.from({ length: 24 }, (_, i) => i) },
  { mines: 3, opened: [0, 1, 2] },
  { mines: 5, opened: [0, 6, 12, 18, 24] },
  { mines: 10, opened: [24, 23] },
  { mines: 24, opened: [7] },
];
const wonRounds = reported.map(() => 0);
const drawn = Array.from({ length: TILES - 1 }, (_, j) => new Uint32Array(TILES - j));
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
const referencePays = multiplier({ mines: 1, tiles: 1 });
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const round = result(serverSeed, "fg-simulation", (n % 1000) + 1, { mines: TILES - 1 });
  round.draws.forEach((d, j) => (drawn[j][d.index] += 1));
  reported.forEach((r, i) => {
    if (wins(round.mines.slice(0, r.mines), r.opened)) wonRounds[i] += 1;
  });
  if (wins(round.mines.slice(0, 1), [12])) referencePaid += referencePays;
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const observedCounts = [];
const expectedCounts = [];
let chi2 = 0;
let df = 0;
drawn.forEach((counts, j) => {
  const inputs = inputsPerIndex(TILES - j);
  counts.forEach((seen, index) => {
    const expected = (rounds * Number(inputs[index])) / 2 ** 32;
    chi2 += (seen - expected) ** 2 / expected;
    observedCounts.push(seen);
    expectedCounts.push(expected);
  });
  df += counts.length - 1;
});
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const simulated = reported.map((r, i) => {
  const e = enumerate({ mines: r.mines, tiles: r.opened.length });
  const winRate = wonRounds[i] / rounds;
  const stdErr = Math.sqrt((e.statedChance * (1 - e.statedChance)) / rounds);
  return { ...r, wins: wonRounds[i], winRate, minChance: e.minChance, maxChance: e.maxChance, rtp: winRate * e.multiplier, z: (winRate - e.statedChance) / stdErr };
});
const referenceExactRtp = (1 - chanceOneMine[12]) * referencePays;
const referenceSigma = Math.sqrt(referenceExactRtp * (referencePays - referenceExactRtp));
save(
  `${here}simulation.json`,
  JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, settings: simulated, convergence: { setting: "1 mine, tile 12 opened (1 pick)", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { observed: observedCounts, expected: expectedCounts } }, null, 2) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
