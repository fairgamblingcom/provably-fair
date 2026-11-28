// Plays real HMAC rounds of Shuffle Tower and tests the results against the exact chances. Run: node shuffle/audits/tower/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { inputsPerIndex } from "../../../provably-fair/core.mjs";
import { RETURN, ROWS, enumerate, multiplier, play, result } from "../../../provably-fair/tower.mjs";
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
// for every 1,000 nonces from 0 to 999. Every round draws the 27 floats of an easy tower.
// Pass or fail is one chi-squared test: the position each float gives, floor(float × tiles left), against the exact
// count of floats that give it. The draws use different floats, so their statistics add up. The return of three
// plans is reported, not tested.
const started = Date.now();
const LEFT = [4, 3, 2];
const seen = Array.from({ length: ROWS * 3 }, (_, i) => new Uint32Array(LEFT[i % 3]));
const reported = [{ difficulty: "easy", picks: [0, 1, 2] }, { difficulty: "hard", picks: [1] }, { difficulty: "master", picks: [3, 0] }];
const returned = reported.map(() => 0);
let serverSeed = "";
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const convergence = [];
let referencePaid = 0;
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const easy = result(serverSeed, "fg-simulation", n % 1000, { difficulty: "easy" });
  easy.floats.forEach((float, i) => (seen[i][Math.floor(float * LEFT[i % 3])] += 1));
  reported.forEach((plan, i) => {
    const tiles = plan.difficulty === "easy" ? easy.safeTiles : result(serverSeed, "fg-simulation", n % 1000, plan).safeTiles;
    const outcome = play(tiles, plan.picks);
    if (!outcome.lost) {
      const paid = multiplier(plan, outcome.rows);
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
  const inputs = inputsPerIndex(LEFT[i % 3]);
  counts.forEach((count, value) => {
    const expected = (rounds * Number(inputs[value])) / 2 ** 32;
    chi2 += (count - expected) ** 2 / expected;
    outcomes.push(`float ${i + 1} = position ${value}`);
    observed.push(count);
    expectedCounts.push(expected);
  });
  df += counts.length - 1;
});
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const sigmaPlan = enumerate({ difficulty: "easy", rows: 3 });
const sigma = sigmaPlan.multiplier * Math.sqrt(sigmaPlan.chance * (1 - sigmaPlan.chance));
save(
  new URL("simulation.json", import.meta.url),
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      plans: reported.map((plan, i) => ({ ...plan, rtp: returned[i] / rounds, exactRtp: RETURN })),
      convergence: { setting: "Easy, 3 rows", exactRtp: RETURN, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes, observed, expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
