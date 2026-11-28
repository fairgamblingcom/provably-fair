// Stake Rock Paper Scissors, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/rock-paper-scissors/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { HANDS, inputsPerIndex, multiplier, result } from "../../../provably-fair/rock-paper-scissors.mjs";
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

// Simulation: real HMAC rounds, 20 hands of the house per nonce, and a fresh random server seed every 1,000
// nonces. Pass or fail is one chi-squared test: the hand of the house in each of the 20 rounds against its exact
// input counts. The rounds use different floats, so their statistics add up. The return of a player who always
// plays rock and cashes out after one, two or three wins is reported, not tested.
const started = Date.now();
const HANDS_PER_NONCE = 20;
// Exact chance that an always-rock player reaches `target` wins within the 20 hands before a paper of the house.
const exactAlwaysRock = (target) => {
  const [rock, paper, scissors] = ["rock", "paper", "scissors"].map((hand) => Number(inputsPerIndex(3)[HANDS.indexOf(hand)]) / 2 ** 32);
  let live = Array.from({ length: target }, (_, w) => (w === 0 ? 1 : 0));
  let reached = 0;
  for (let hand = 0; hand < HANDS_PER_NONCE; hand++) {
    const next = Array(target).fill(0);
    live.forEach((p, w) => {
      next[w] += p * rock;
      if (w + 1 === target) reached += p * scissors;
      else next[w + 1] += p * scissors;
    });
    live = next;
  }
  return reached;
};
const seen = Array.from({ length: HANDS_PER_NONCE }, () => new Uint32Array(3));
const reported = [1, 2, 3];
const returned = reported.map(() => 0);
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
const referenceIndex = 1;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { house } = result(serverSeed, "fg-simulation", (n % 1000) + 1, HANDS_PER_NONCE);
  house.forEach((hand, round) => (seen[round][HANDS.indexOf(hand)] += 1));
  reported.forEach((target, i) => {
    let wins = 0;
    for (const hand of house) {
      if (hand === "paper") return;
      if (hand === "scissors" && ++wins === target) {
        returned[i] += multiplier(target);
        if (i === referenceIndex) referencePaid += multiplier(target);
        return;
      }
    }
  });
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const inputs = inputsPerIndex(3);
const expectedCounts = [];
let chi2 = 0;
for (const counts of seen) {
  counts.forEach((count, hand) => {
    const expected = (rounds * Number(inputs[hand])) / 2 ** 32;
    chi2 += (count - expected) ** 2 / expected;
    expectedCounts.push(expected);
  });
}
const df = HANDS_PER_NONCE * 2;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExactRtp = exactAlwaysRock(reported[referenceIndex]) * multiplier(reported[referenceIndex]);
const referenceSigma = Math.sqrt(referenceExactRtp * (multiplier(reported[referenceIndex]) - referenceExactRtp));
save(
  `${here}simulation.json`,
  JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, alwaysRock: reported.map((wins, i) => ({ wins, rtp: returned[i] / rounds, note: "a game still undecided after 20 rounds counts as nothing paid" })), convergence: { setting: "Always rock, cash out after 2 wins", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { observed: seen.flatMap((counts) => Array.from(counts)), expected: expectedCounts } }, null, 2) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
