// Stake Blackjack, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/blackjack/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { inputsPerIndex, play, result } from "../../../provably-fair/blackjack.mjs";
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

// Simulation: real HMAC rounds and a fresh random server seed every 1,000 nonces. Pass or fail is one chi-squared
// test: the card of each of the first eight draws against its exact input counts, 52 cards each. The draws use
// different floats, so their statistics add up. The return of a simple way to play is reported, not tested: hit
// below 17, never double or split.
// Exact return of "hit below 17, never double or split" over unlimited decks, for the reference line of the chart.
const exactHitBelow17 = () => {
  const VALUES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const chance = (v) => (v === 10 ? 4 / 13 : 1 / 13);
  const add = (sum, soft, v) => {
    let s = sum + v;
    let aces = (soft ? 1 : 0) + (v === 11 ? 1 : 0);
    while (s > 21 && aces > 0) {
      s -= 10;
      aces -= 1;
    }
    return [s, aces > 0];
  };
  const merge = (out, dist, weight) => {
    for (const [t, p] of Object.entries(dist)) out[t] = (out[t] ?? 0) + p * weight;
  };
  const dealerMemo = new Map();
  const dealerFrom = (sum, soft) => {
    const key = `${sum}${soft}`;
    if (dealerMemo.has(key)) return dealerMemo.get(key);
    let out = {};
    if (sum > 21) out = { 22: 1 };
    else if (sum >= 17) out = { [sum]: 1 };
    else for (const v of VALUES) merge(out, dealerFrom(...add(sum, soft, v)), chance(v));
    dealerMemo.set(key, out);
    return out;
  };
  const playerMemo = new Map();
  const playerFrom = (sum, soft) => {
    const key = `${sum}${soft}`;
    if (playerMemo.has(key)) return playerMemo.get(key);
    let out = {};
    if (sum > 21) out = { 22: 1 };
    else if (sum >= 17) out = { [sum]: 1 };
    else for (const v of VALUES) merge(out, playerFrom(...add(sum, soft, v)), chance(v));
    playerMemo.set(key, out);
    return out;
  };
  const isBlackjack = (a, b) => a + b === 21;
  let dealerNoBlackjack = {};
  let dealerBlackjackChance = 0;
  let dealerNoBlackjackChance = 0;
  for (const up of VALUES)
    for (const hole of VALUES) {
      const p = chance(up) * chance(hole);
      if (isBlackjack(up, hole)) dealerBlackjackChance += p;
      else {
        dealerNoBlackjackChance += p;
        merge(dealerNoBlackjack, dealerFrom(...add(up === 11 ? 11 : up, up === 11, hole)), p);
      }
    }
  let expected = 0;
  let second = 0;
  for (const a of VALUES)
    for (const b of VALUES) {
      const p = chance(a) * chance(b);
      if (isBlackjack(a, b)) {
        expected += p * (dealerBlackjackChance * 1 + dealerNoBlackjackChance * 2.5);
        second += p * (dealerBlackjackChance * 1 + dealerNoBlackjackChance * 2.5 ** 2);
        continue;
      }
      for (const [fin, q] of Object.entries(playerFrom(...add(a === 11 ? 11 : a, a === 11, b)))) {
        const s = Number(fin);
        if (s > 21) continue;
        for (const [d, r] of Object.entries(dealerNoBlackjack)) {
          const t = Number(d);
          expected += p * q * r * (t === 22 || s > t ? 2 : s === t ? 1 : 0);
          second += p * q * r * (t === 22 || s > t ? 4 : s === t ? 1 : 0);
        }
      }
    }
  return { expected, second };
};
const started = Date.now();
const DRAWS = 8;
const seen = Array.from({ length: DRAWS }, () => new Uint32Array(52));
const hitBelow17 = Array.from({ length: 12 }, () => "hit");
let staked = 0;
let paid = 0;
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const round = result(serverSeed, "fg-simulation", (n % 1000) + 1, 24);
  for (let draw = 0; draw < DRAWS; draw++) seen[draw][round.indexes[draw]] += 1;
  // "Hit below 17" as a list of decisions: the hand is replayed card by card to see where it stops.
  let count = 0;
  let sum = 0;
  let aces = 0;
  const take = (index) => {
    const rank = Math.floor(index / 4);
    sum += rank === 12 ? 11 : rank >= 8 ? 10 : rank + 2;
    if (rank === 12) aces += 1;
    while (sum > 21 && aces > 0) {
      sum -= 10;
      aces -= 1;
    }
  };
  take(round.indexes[0]);
  take(round.indexes[1]);
  let next = 4;
  while (sum < 17) {
    take(round.indexes[next++]);
    count += 1;
  }
  const game = play(round.indexes, hitBelow17.slice(0, count));
  staked += game.staked;
  paid += game.paid;
  referencePaid += game.paid;
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const inputs = inputsPerIndex(52);
const expectedCounts = [];
let chi2 = 0;
for (const counts of seen) {
  counts.forEach((count, index) => {
    const expected = (rounds * Number(inputs[index])) / 2 ** 32;
    chi2 += (count - expected) ** 2 / expected;
    expectedCounts.push(expected);
  });
}
const df = DRAWS * 51;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExact = exactHitBelow17();
const referenceSigma = Math.sqrt(referenceExact.second - referenceExact.expected ** 2);
save(`${here}simulation.json`, JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, hitBelow17NeverDoubleOrSplit: { rtp: paid / staked }, convergence: { setting: "Hit below 17, never double or split", exactRtp: referenceExact.expected, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { observed: seen.flatMap((counts) => Array.from(counts)), expected: expectedCounts } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
