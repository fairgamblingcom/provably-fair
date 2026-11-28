// Plays real HMAC rounds of Shuffle Floor is Lava and tests the results against the exact chances. Run: node shuffle/audits/floor-is-lava/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { floats, inputsPerIndex } from "../../../provably-fair/core.mjs";
import { LEVELS, RETURN, TILES, enumerate, play, result } from "../../../provably-fair/floor-is-lava.mjs";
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
// for every 1,000 nonces from 0 to 999.
// Pass or fail is one chi-squared test: the value of each of the first 16 draws, floor(float × numbers left),
// against the exact count of floats that give it. The draws use different floats, so their statistics add up. A full
// board needs 147 floats. Every twentieth round builds it and plays three plans. Their return is reported, not tested.
const started = Date.now();
const DRAWS = 16;
const seen = Array.from({ length: DRAWS }, (_, i) => new Uint32Array(TILES * LEVELS - i));
const reported = [{ difficulty: "easy", picks: [24, 24] }, { difficulty: "hard", picks: [0] }, { difficulty: "toxic", picks: [48] }];
const returned = reported.map(() => 0);
let played = 0;
let serverSeed = "";
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const convergence = [];
let referencePaid = 0;
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  floats(serverSeed, "fg-simulation", n % 1000, DRAWS).forEach((float, i) => (seen[i][Math.floor(float * (TILES * LEVELS - i))] += 1));
  if (n % 20 === 0) {
    played += 1;
    const { boards } = result(serverSeed, "fg-simulation", n % 1000);
    reported.forEach((plan, i) => {
      const outcome = play(boards, plan, plan.picks);
      if (!outcome.lost) {
        const paid = Number(outcome.steps.at(-1).multiplier[0]) / Number(outcome.steps.at(-1).multiplier[1]);
        returned[i] += paid;
        if (i === 0) referencePaid += paid;
      }
    });
  }
  if (n + 1 === checkpoints[convergence.length]) convergence.push({ rounds: n + 1, rtp: referencePaid / played });
}
let chi2 = 0;
let df = 0;
const outcomes = [];
const observed = [];
const expectedCounts = [];
seen.forEach((counts, i) => {
  const inputs = inputsPerIndex(TILES * LEVELS - i);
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
const sigmaPlan = enumerate({ difficulty: "easy" }).find((point) => point.level === 1 && point.round === 2);
const sigma = sigmaPlan.multiplier * Math.sqrt(sigmaPlan.chance * (1 - sigmaPlan.chance));
save(
  new URL("simulation.json", import.meta.url),
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      roundsPlayedInFull: played,
      plans: reported.map((plan, i) => ({ ...plan, rtp: returned[i] / played, exactRtp: RETURN })),
      convergence: { setting: "Easy, 2 steps", exactRtp: RETURN, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes, observed, expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
