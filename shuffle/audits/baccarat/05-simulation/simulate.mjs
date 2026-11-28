// Plays real HMAC rounds of Shuffle Baccarat and tests the results against the exact chances. Run: node shuffle/audits/baccarat/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { floats, inputsPerIndex } from "../../../provably-fair/core.mjs";
import { enumerate, result, returns } from "../../../provably-fair/baccarat.mjs";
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
const exact = enumerate();
const perCard = inputsPerIndex(52).map(Number);

// Simulation: real HMAC rounds with a fresh random server seed, 64 hex characters as Shuffle describes its own,
// for every 1,000 nonces from 0 to 999.
// Pass or fail is one chi-squared test: the card at each of the six places of the float sequence against the exact
// count of floats that give it. The places use different floats, so their statistics add up. The share of the three
// outcomes and the return of the three main bets are reported, not tested.
const started = Date.now();
const seen = Array.from({ length: 6 }, () => new Uint32Array(52));
const outcomes = { PLAYER_WIN: 0, BANKER_WIN: 0, TIE: 0 };
const main = ["PLAYER", "BANKER", "TIE"];
const returned = main.map(() => 0);
let serverSeed = "";
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const convergence = [];
let referencePaid = 0;
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  floats(serverSeed, "fg-simulation", n % 1000, 6).forEach((f, place) => (seen[place][Math.floor(f * 52)] += 1));
  const r = result(serverSeed, "fg-simulation", n % 1000);
  outcomes[r.outcome] += 1;
  main.forEach((bet, i) => (returned[i] += returns(r, bet)));
  referencePaid += returns(r, "PLAYER");
  if (n + 1 === checkpoints[convergence.length]) convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
}
let chi2 = 0;
const binNames = [];
const observed = [];
const expectedCounts = [];
seen.forEach((counts, place) =>
  counts.forEach((count, card) => {
    const expected = (rounds * perCard[card]) / 2 ** 32;
    chi2 += (count - expected) ** 2 / expected;
    binNames.push(`place ${place + 1} = card ${card}`);
    observed.push(count);
    expectedCounts.push(expected);
  }),
);
const df = 6 * 51;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const sigma = Math.sqrt(4 * exact.outcomes.PLAYER_WIN + exact.outcomes.TIE - exact.rtp.PLAYER ** 2);
save(
  new URL("simulation.json", import.meta.url),
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      outcomes: Object.fromEntries(Object.entries(outcomes).map(([k, v]) => [k, { share: v / rounds, exact: exact.outcomes[k] }])),
      bets: main.map((bet, i) => ({ bet, rtp: returned[i] / rounds, exactRtp: exact.rtp[bet] })),
      convergence: { setting: "Player bet", exactRtp: exact.rtp.PLAYER, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes: binNames, observed, expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
