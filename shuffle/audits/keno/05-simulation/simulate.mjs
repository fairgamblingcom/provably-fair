// Plays real HMAC rounds of Shuffle Keno and tests the results against the exact chances. Run: node shuffle/audits/keno/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { DRAWS, SQUARES, enumerate, hits, multiplier, result } from "../../../provably-fair/keno.mjs";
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
// Pass or fail is one chi-squared test: the value of each of the ten draws, ceil(float × numbers left), against the
// exact count of floats that give it. The ten draws use different floats, so their statistics add up. The return of
// three settings is reported, not tested.
const started = Date.now();
const seen = Array.from({ length: DRAWS }, (_, i) => new Uint32Array(SQUARES - i + 1));
const reported = [{ risk: "classic", picks: [1, 2, 3, 4, 5] }, { risk: "low", picks: [7] }, { risk: "high", picks: [31, 32, 33, 34, 35, 36, 37, 38, 39, 40] }];
const returned = reported.map(() => 0);
let serverSeed = "";
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const convergence = [];
let referencePaid = 0;
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { draws, drawn } = result(serverSeed, "fg-simulation", n % 1000);
  draws.forEach((draw, position) => (seen[position][draw.value] += 1));
  reported.forEach((setting, i) => {
    const paid = multiplier({ risk: setting.risk, picks: setting.picks.length }, hits(drawn, setting.picks));
    returned[i] += paid;
    if (i === 0) referencePaid += paid;
  });
  if (n + 1 === checkpoints[convergence.length]) convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
}
// Value k of a draw with n numbers left comes from the floats j / 2^32 with (k − 1) × 2^32 / n < j <= k × 2^32 / n.
// The float 0 gives the value 0, which is no number of the board. It is one float in 2^32 and is left out of the test.
const INPUTS = 2n ** 32n;
let chi2 = 0;
let df = 0;
const outcomes = [];
const observed = [];
const expectedCounts = [];
seen.forEach((counts, position) => {
  const left = BigInt(SQUARES - position);
  for (let k = 1n; k <= left; k++) {
    const upper = k === left ? INPUTS - 1n : (k * INPUTS) / left;
    const inputs = Number(upper - ((k - 1n) * INPUTS) / left);
    const expected = (rounds * inputs) / Number(INPUTS);
    chi2 += (counts[Number(k)] - expected) ** 2 / expected;
    outcomes.push(`draw ${position + 1} = ${k}`);
    observed.push(counts[Number(k)]);
    expectedCounts.push(expected);
  }
  df += Number(left) - 1;
});
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const sigmaSetting = enumerate({ risk: "classic", picks: 5 });
const sigma = Math.sqrt(sigmaSetting.byHits.reduce((sum, h) => sum + h.chance * h.multiplier ** 2, 0) - sigmaSetting.rtp ** 2);
save(
  new URL("simulation.json", import.meta.url),
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      settings: reported.map((setting, i) => ({ ...setting, rtp: returned[i] / rounds, exactRtp: enumerate({ risk: setting.risk, picks: setting.picks.length }).rtp })),
      convergence: { setting: "Classic, 5 picks", exactRtp: enumerate({ risk: "classic", picks: 5 }).rtp, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes, observed, expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
