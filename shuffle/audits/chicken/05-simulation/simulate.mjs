// Plays real HMAC rounds of Shuffle Chicken and tests the results against the exact chances. Run: node shuffle/audits/chicken/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { inputsPerIndex } from "../../../provably-fair/core.mjs";
import { LANES, RETURN, TOTAL_LANES, enumerate, multiplier, result } from "../../../provably-fair/chicken.mjs";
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
// for every 1,000 nonces from 0 to 999. Every round draws the ten values of expert. The first values are the values of
// the other difficulties, so one round counts for all four.
// Pass or fail is one chi-squared test: the value of each of the ten draws, floor(float × (20 − index)), against the
// exact count of floats that give it. The draws use different floats, so their statistics add up. The return of three
// plans is reported, not tested.
const started = Date.now();
const DRAWS = TOTAL_LANES - LANES.expert;
const seen = Array.from({ length: DRAWS }, (_, i) => new Uint32Array(TOTAL_LANES - i));
const reported = [{ difficulty: "easy", lanes: 5 }, { difficulty: "hard", lanes: 2 }, { difficulty: "expert", lanes: 1 }];
const returned = reported.map(() => 0);
let serverSeed = "";
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const convergence = [];
let referencePaid = 0;
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { values } = result(serverSeed, "fg-simulation", n % 1000, { difficulty: "expert" });
  values.forEach((value, i) => (seen[i][value] += 1));
  reported.forEach((plan, i) => {
    const danger = Math.min(...values.slice(0, TOTAL_LANES - LANES[plan.difficulty]));
    if (plan.lanes <= danger) {
      const paid = multiplier(plan, plan.lanes);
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
  const inputs = inputsPerIndex(TOTAL_LANES - i);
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
const sigmaPlan = enumerate({ difficulty: "easy", lanes: 5 });
const sigma = sigmaPlan.multiplier * Math.sqrt(sigmaPlan.chance * (1 - sigmaPlan.chance));
save(
  new URL("simulation.json", import.meta.url),
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      plans: reported.map((plan, i) => ({ ...plan, rtp: returned[i] / rounds, exactRtp: RETURN })),
      convergence: { setting: "Easy, 5 lanes", exactRtp: RETURN, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes, observed, expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
