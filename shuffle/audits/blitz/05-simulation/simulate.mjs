// Plays real HMAC rounds of Shuffle Blitz and tests the results against the exact chances. Run: node shuffle/audits/blitz/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { floats, inputsPerIndex } from "../../../provably-fair/core.mjs";
import { RETURN, enumerate, multiplier } from "../../../provably-fair/blitz.mjs";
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
const perCard = inputsPerIndex(52).map(Number);

// Simulation: real HMAC rounds with a fresh random server seed, 64 hex characters as Shuffle describes its own,
// for every 1,000 nonces from 0 to 999. Every round draws 16 cards.
// Pass or fail is one chi-squared test: the card at each of the 16 places against the exact count of floats that
// give it. The places use different floats, so their statistics add up. The share of rounds in which the first 5, 10
// and 15 cards are all different is reported with the return, not tested.
const started = Date.now();
const seen = Array.from({ length: 16 }, () => new Uint32Array(52));
const reported = [5, 10, 15];
const won = reported.map(() => 0);
let serverSeed = "";
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const convergence = [];
let referencePaid = 0;
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const cards = floats(serverSeed, "fg-simulation", n % 1000, 16).map((f) => Math.floor(f * 52));
  cards.forEach((card, place) => (seen[place][card] += 1));
  const firstRepeat = cards.findIndex((card, i) => cards.indexOf(card) < i);
  reported.forEach((count, i) => (won[i] += firstRepeat === -1 || firstRepeat >= count ? 1 : 0));
  if (firstRepeat === -1 || firstRepeat >= reported[0]) referencePaid += multiplier({ cards: reported[0] });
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
const df = 16 * 51;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const sigma = multiplier({ cards: 5 }) * Math.sqrt(enumerate({ cards: 5 }).chance * (1 - enumerate({ cards: 5 }).chance));
save(
  new URL("simulation.json", import.meta.url),
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      settings: reported.map((cards, i) => ({ cards, wins: won[i], winRate: won[i] / rounds, exactChance: enumerate({ cards }).chance, rtp: (won[i] / rounds) * multiplier({ cards }), exactRtp: RETURN })),
      convergence: { setting: "5 cards", exactRtp: RETURN, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes, observed, expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
