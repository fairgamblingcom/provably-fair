// Stake Video Poker, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/video-poker/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CARDS_IN_PLAY, DECK, LINES, PAYS, bestHold, enumerate, handOf, inputsPerIndex, play, result } from "../../../provably-fair/video-poker.mjs";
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

// The exact chances of step 2, recomputed here.
const exact = enumerate();

// Simulation: real HMAC rounds and a fresh random server seed every 1,000 nonces. Pass or fail is one chi-squared
// test: the pick of each of the first ten cards against its exact input counts. The first card is one of 52, the
// second one of 51 and so on. The picks use different floats, so their statistics add up. The returns of three ways
// to play are reported, not tested: the best holds, the simple rule of the session, and holding nothing.
const started = Date.now();
const seen = Array.from({ length: CARDS_IN_PLAY }, (_, i) => new Uint32Array(DECK - i));
// The simple rule: keep a straight or a flush, else every card of a pair or more, else four cards of one suit, else
// jacks and higher.
const simpleRule = (dealt) => {
  const line = handOf(dealt);
  if (line === "straight" || line === "flush" || line === "straightFlush" || line === "royalFlush") return [1, 2, 3, 4, 5];
  const rank = dealt.map((c) => c >> 2);
  const suit = dealt.map((c) => c & 3);
  const count = (r) => rank.filter((x) => x === r).length;
  if (rank.some((r) => count(r) >= 2)) return [1, 2, 3, 4, 5].filter((p) => count(rank[p - 1]) >= 2);
  const four = [0, 1, 2, 3].find((s) => suit.filter((x) => x === s).length === 4);
  if (four !== undefined) return [1, 2, 3, 4, 5].filter((p) => suit[p - 1] === four);
  return [1, 2, 3, 4, 5].filter((p) => rank[p - 1] >= 9);
};
const ways = { bestHolds: (dealt) => bestHold(dealt).holds, simpleRule, holdNothing: () => [] };
const returned = Object.fromEntries(Object.keys(ways).map((k) => [k, 0]));
const linesSeen = Object.fromEntries(LINES.map((l) => [l, 0]));
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const round = result(serverSeed, "fg-simulation", (n % 1000) + 1);
  round.picks.forEach((pick, i) => (seen[i][pick] += 1));
  const dealt = round.deck.slice(0, 5);
  for (const [name, hold] of Object.entries(ways)) {
    const game = play(round.deck, hold(dealt));
    returned[name] += game.multiplier;
    if (name === "bestHolds") {
      linesSeen[game.hand] += 1;
      referencePaid += game.multiplier;
    }
  }
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const observedCounts = [];
const expectedCounts = [];
let chi2 = 0;
let df = 0;
seen.forEach((counts, i) => {
  const inputs = inputsPerIndex(DECK - i);
  df += DECK - i - 1;
  counts.forEach((count, pick) => {
    const expected = (rounds * Number(inputs[pick])) / 2 ** 32;
    chi2 += (count - expected) ** 2 / expected;
    observedCounts.push(count);
    expectedCounts.push(expected);
  });
});
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExactRtp = exact.rtp;
const referenceSigma = Math.sqrt(LINES.reduce((s, l) => s + exact.chanceByLine[l] * PAYS[l] ** 2, 0) - referenceExactRtp ** 2);
save(
  `${here}simulation.json`,
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      rtp: Object.fromEntries(Object.entries(returned).map(([k, v]) => [k, v / rounds])),
      exactRtpWithBestHolds: exact.rtp,
      linesWithBestHolds: Object.fromEntries(LINES.map((l) => [l, { seen: linesSeen[l], expected: exact.chanceByLine[l] * rounds }])),
      convergence: { setting: "Best holds", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence },
      counts: { observed: observedCounts, expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
