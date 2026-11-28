// Plays real HMAC rounds of Shuffle Mines and tests the results against the exact chances. Run: node shuffle/audits/mines/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { inputsPerIndex } from "../../../provably-fair/core.mjs";
import { TILES, enumerate, multiplier, play, result } from "../../../provably-fair/mines.mjs";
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
// for every 1,000 nonces from 0 to 999. Every round places 24 mines. The first m of them are the mines of a round
// with m mines, so one round counts for every number of mines.
// Pass or fail is one chi-squared test: the value of each of the 24 draws, floor(float × tiles left), against the
// exact count of floats that give it. The draws use different floats, so their statistics add up. The return of three
// plans is reported, not tested.
const started = Date.now();
const DRAWS = TILES - 1;
const seen = Array.from({ length: DRAWS }, (_, i) => new Uint32Array(TILES - i));
const reported = [{ mines: 1, picks: [0, 1, 2] }, { mines: 3, picks: [12] }, { mines: 10, picks: [7, 19] }];
const returned = reported.map(() => 0);
let serverSeed = "";
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const convergence = [];
let referencePaid = 0;
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { draws, mines } = result(serverSeed, "fg-simulation", n % 1000, { mines: DRAWS });
  draws.forEach((draw, i) => (seen[i][draw.value] += 1));
  reported.forEach((plan, i) => {
    const outcome = play(mines.slice(0, plan.mines), plan.picks);
    if (!outcome.lost) {
      const paid = multiplier(plan, outcome.gems);
      returned[i] += paid;
      if (i === 0) referencePaid += paid;
    }
  });
  if (n + 1 === checkpoints[convergence.length]) convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
}
let chi2 = 0;
let df = 0;
const outcomes = [];
const observed = [];
const expectedCounts = [];
seen.forEach((counts, i) => {
  const inputs = inputsPerIndex(TILES - i);
  counts.forEach((count, value) => {
    const expected = (rounds * Number(inputs[value])) / 2 ** 32;
    chi2 += (count - expected) ** 2 / expected;
    outcomes.push(`draw ${i + 1} = ${value}`);
    observed.push(count);
    expectedCounts.push(expected);
  });
  df += counts.length - 1;
});
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const sigmaPlan = enumerate({ mines: 1, gems: 3 });
const sigma = sigmaPlan.multiplier * Math.sqrt(sigmaPlan.chance * (1 - sigmaPlan.chance));
save(
  new URL("simulation.json", import.meta.url),
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      plans: reported.map((plan, i) => ({ ...plan, rtp: returned[i] / rounds, exactRtp: enumerate({ mines: plan.mines, gems: plan.picks.length }).rtp })),
      convergence: { setting: "1 mine, 3 picks", exactRtp: enumerate({ mines: 1, gems: 3 }).rtp, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes, observed, expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
