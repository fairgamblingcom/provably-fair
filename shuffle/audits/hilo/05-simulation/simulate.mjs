// Plays real HMAC rounds of Shuffle Hilo and tests the results against the exact chances. Run: node shuffle/audits/hilo/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { inputsPerIndex } from "../../../provably-fair/core.mjs";
import { RETURN, guesses, play, result, valueOf } from "../../../provably-fair/hilo.mjs";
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
// for every 1,000 nonces from 0 to 999. Every round draws eight cards.
// Pass or fail is one chi-squared test: the card at each of the eight places against the exact count of floats that
// give it. The places use different floats, so their statistics add up. The return of two plans is reported, not
// tested: guess once on the better side from the first card drawn and cash out, and the same three times in a row.
const started = Date.now();
const seen = Array.from({ length: 8 }, () => new Uint32Array(52));
const returned = [0, 0];
let serverSeed = "";
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const convergence = [];
let referencePaid = 0;
const better = (value) => (guesses(value).up.ranks >= guesses(value).down.ranks ? "up" : "down");
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { cards } = result(serverSeed, "fg-simulation", n % 1000, { cards: 8 });
  cards.forEach((card, place) => (seen[place][card] += 1));
  [1, 3].forEach((length, i) => {
    const choices = [];
    for (let k = 0; k < length; k++) choices.push(better(valueOf(cards[k])));
    const outcome = play(cards[0], cards.slice(1, 1 + length), choices);
    if (!outcome.lost) {
      const paid = Number(outcome.multiplier[0]) / Number(outcome.multiplier[1]);
      returned[i] += paid;
      if (i === 0) referencePaid += paid;
    }
  });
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
// One guess on the better side of a uniformly drawn start card, paid 0.99 × 13 / ranks.
let hiloSecondMoment = 0;
for (let value = 1; value <= 13; value++) hiloSecondMoment += (Math.max(guesses(value).up.ranks, guesses(value).down.ranks) / 13) * ((RETURN * 13) / Math.max(guesses(value).up.ranks, guesses(value).down.ranks)) ** 2;
const sigma = Math.sqrt(hiloSecondMoment / 13 - RETURN ** 2);
save(
  new URL("simulation.json", import.meta.url),
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      plans: [{ plan: "one guess on the better side, then cash out", rtp: returned[0] / rounds, exactRtp: RETURN }, { plan: "three guesses on the better side, then cash out", rtp: returned[1] / rounds, exactRtp: RETURN }],
      convergence: { setting: "One guess on the better side, then cash out", exactRtp: RETURN, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes, observed, expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
