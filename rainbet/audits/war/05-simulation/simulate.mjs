// Simulates real deals, always to war, and tests the first deal against the exact chances with chi-squared; writes simulation.json. Usage: node rainbet/audits/war/05-simulation/simulate.mjs [rounds, default 1,000,000]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { result } from "../../../provably-fair/war.mjs";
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

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const rounds = Number(process.argv[2] ?? 1_000_000);
const rank = (card) => "23456789TJQKA".indexOf(card[0]);

// Deal order from the 26 cards: player, dealer, then per war: three burned cards and the war card for the player,
// three burned cards and the war card for the dealer. 2 + 3 × 8 = 26 cards cover the first deal and three wars.
function play(cards, onTie, ante = 1) {
  const deal = { playerCard: cards[0], dealerCard: cards[1], warRounds: [] };
  let p = cards[0], d = cards[1];
  if (rank(p) !== rank(d)) return { deal, status: rank(p) > rank(d) ? "player-win" : "player-lose", staked: ante, payout: rank(p) > rank(d) ? 2 * ante : 0, ties: 0 };
  if (onTie === "surrender") return { deal, status: "player-surrender", staked: ante, payout: ante / 2, ties: 1 };
  let ties = 1;
  for (let k = 0; k < 3; k++) {
    const o = 2 + 8 * k;
    const r = { playerBurned: cards.slice(o, o + 3), playerCard: cards[o + 3], dealerBurned: cards.slice(o + 4, o + 7), dealerCard: cards[o + 7] };
    deal.warRounds.push(r);
    p = r.playerCard; d = r.dealerCard;
    if (rank(p) !== rank(d)) return { deal, status: rank(p) > rank(d) ? "player-war-win" : "player-war-lose", staked: 2 * ante, payout: rank(p) > rank(d) ? 3 * ante : 0, ties };
    ties += 1;
  }
  return { deal, status: "four-ties", staked: 2 * ante, payout: 12 * ante, ties };
}

// The exact chances from 04-rtp-payouts/enumeration.json, written by rtp.mjs: atLeast[k] is the chance of at least
// k ties in a row (at least 0 is certain).
const { chanceOfTiesInARow, main } = read("04-rtp-payouts/enumeration.json");
const atLeast = [1, ...chanceOfTiesInARow];

// Main bet, always to war: a first deal without a tie pays 2 or 0 on a stake of 1; after a tie the stake is 2 and a war
// pays 3 (win) or 0 (loss); a tie in a war goes to the next war without a new raise (rules: "four consecutive ties pay a
// 10:1 bonus on the main bet and end the game"); the fourth tie pays 1 + 10 + 1 = 12.
const outcomes = [
  { stake: 1, payout: 2, p: (1 - atLeast[1]) / 2 }, { stake: 1, payout: 0, p: (1 - atLeast[1]) / 2 },
  { stake: 2, payout: 3, p: (atLeast[1] - atLeast[4]) / 2 }, { stake: 2, payout: 0, p: (atLeast[1] - atLeast[4]) / 2 },
  { stake: 2, payout: 12, p: atLeast[4] },
];
const eStake = outcomes.reduce((a, o) => a + o.p * o.stake, 0);

// Simulation: real deals, a fresh random server seed every 1,000 nonces, always to war. One chi-squared test of the
// first deal (player higher, dealer higher, tie) against the exact chances. Running RTP per amount staked.
const started = Date.now();
const counts = { "player higher": 0, "dealer higher": 0, tie: 0 };
const exactRef = main.perStaked;
const sigma = Math.sqrt(outcomes.reduce((a, o) => a + o.p * (o.payout - exactRef * o.stake) ** 2, 0)) / eStake;
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(rounds / 1000, i / 39)));
const convergence = [];
let paid = 0, staked = 0, serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const cards = result(serverSeed, "fg-simulation", n % 1000);
  const a = rank(cards[0]), b = rank(cards[1]);
  counts[a > b ? "player higher" : a < b ? "dealer higher" : "tie"] += 1;
  const g = play(cards, "war");
  paid += g.payout; staked += g.staked;
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paid / staked });
}
const names = Object.keys(counts);
const expected = [rounds * (1 - atLeast[1]) / 2, rounds * (1 - atLeast[1]) / 2, rounds * atLeast[1]];
const observed = names.map((k) => counts[k]);
const chi2 = observed.reduce((a, o, i) => a + (o - expected[i]) ** 2 / expected[i], 0);
const df = 2;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
save(
  `${audit}05-simulation/simulation.json`,
  JSON.stringify(
    {
      rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass },
      convergence: { setting: "Main bet, always go to war, RTP per amount staked", exactRtp: exactRef, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes: names, observed, expected },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

if (!pass) process.exit(1);
