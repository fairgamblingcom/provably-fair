// Plays real HMAC rounds of Shuffle Blackjack and tests the results against the exact chances. Run: node shuffle/audits/blackjack/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { floats, inputsPerIndex } from "../../../provably-fair/core.mjs";
import { PERFECT_PAIRS, TWENTY_ONE_PLUS_THREE, enumerateSideBets, sideBets } from "../../../provably-fair/blackjack.mjs";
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
const side = enumerateSideBets();

// Simulation: real HMAC rounds with a fresh random server seed, 64 hex characters as Shuffle describes its own,
// for every 1,000 nonces from 0 to 999. Every round draws eight cards.
// Pass or fail is one chi-squared test of the card at each of the eight places against the exact count of floats that
// give it. The return of the two side bets is reported, not tested.
const started = Date.now();
const perCard = inputsPerIndex(52).map(Number);
const seen = Array.from({ length: 8 }, () => new Uint32Array(52));
let pp = 0;
let t = 0;
let serverSeed = "";
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const convergence = [];
let referencePaid = 0;
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const deck = floats(serverSeed, "fg-simulation", n % 1000, 8).map((f) => Math.floor(f * 52));
  deck.forEach((card, place) => (seen[place][card] += 1));
  const s = sideBets(deck[1], [deck[0], deck[2]]);
  if (s.perfectPair) {
    pp += PERFECT_PAIRS[s.perfectPair];
    referencePaid += PERFECT_PAIRS[s.perfectPair];
  }
  if (s.twentyOnePlusThree) t += TWENTY_ONE_PLUS_THREE[s.twentyOnePlusThree];
  if (n + 1 === checkpoints[convergence.length]) convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
}
let chi2 = 0;
const outcomes = [];
const observed = [];
const expectedCounts = [];
seen.forEach((counts, place) =>
  counts.forEach((count, card) => {
    const expected = (rounds * perCard[card]) / 2 ** 32;
    chi2 += (count - expected) ** 2 / expected;
    outcomes.push(`place ${place + 1} = card ${card}`);
    observed.push(count);
    expectedCounts.push(expected);
  }),
);
const df = 8 * 51;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
let perfectPairsSecondMoment = 0;
for (let d = 0; d < 52; d++) for (let a = 0; a < 52; a++) for (let b = 0; b < 52; b++) {
  const s = sideBets(d, [a, b]);
  if (s.perfectPair) perfectPairsSecondMoment += PERFECT_PAIRS[s.perfectPair] ** 2;
}
const sigma = Math.sqrt(perfectPairsSecondMoment / 52 ** 3 - side.perfectPairs ** 2);
save(
  new URL("simulation.json", import.meta.url),
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      sideBets: { perfectPairs: { rtp: pp / rounds, exactRtp: side.perfectPairs }, twentyOnePlusThree: { rtp: t / rounds, exactRtp: side.twentyOnePlusThree } },
      convergence: { setting: "Perfect Pairs side bet", exactRtp: side.perfectPairs, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes, observed, expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
