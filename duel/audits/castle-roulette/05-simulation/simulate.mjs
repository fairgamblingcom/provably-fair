// Simulates Castle Roulette rounds with random server seeds and drand values and tests the 48 results against their exact chances (chi-squared). Run: node duel/audits/castle-roulette/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RANGE, SECTORS, chance, multiplierOf, roll, rtp } from "../../../provably-fair/castle-roulette.mjs";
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
const count = Number(process.argv[2] ?? 1_000_000);

// The results of Duel's finished rounds, reported next to the simulation.
const history = read("02-rng/history-rounds.json").rounds;
const seen = new Array(RANGE).fill(0);
for (const r of history) seen[r.roll] += 1;
const perSector = SECTORS.map((s) => {
  let p = 0;
  for (let r = s.from; r <= s.to; r++) p += chance(r);
  return { multiplier: s.multiplier, chance: p, rtp: rtp(s.multiplier) };
});

// A fresh random server seed every 1,000 rounds and a random 48-byte drand value every round. The return of a bet on
// the 2x sector is tracked at 40 log-spaced checkpoints.
const started = Date.now();
const sim = new Array(RANGE).fill(0);
const checkpoints = Array.from({ length: 40 }, (_, i) => Math.round(1000 * (count / 1000) ** (i / 39)));
const convergence = [];
let paidOut = 0;
let serverSeed = "";
for (let n = 0; n < count; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const outcome = roll(serverSeed, randomBytes(48).toString("hex"));
  sim[outcome] += 1;
  if (multiplierOf(outcome) === 2) paidOut += 2;
  while (checkpoints.length && n + 1 === checkpoints[0]) convergence.push({ rounds: checkpoints.shift(), rtp: paidOut / (n + 1) });
}
// Chi-squared of the 48 results against count × chance(r); 85.35 is the 0.1 % critical value at 47 degrees of freedom.
let chi2 = 0;
for (let r = 0; r < RANGE; r++) chi2 += (sim[r] - count * chance(r)) ** 2 / (count * chance(r));
const pass = chi2 < 85.35;
const sector2 = perSector.find((s) => s.multiplier === 2);
const sigma = 2 * Math.sqrt(sector2.chance * (1 - sector2.chance));
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds: count, seconds: (Date.now() - started) / 1000, input: "a new random server seed every 1,000 rounds and random 48-byte drand values", chiSquared: { statistic: chi2, df: 47, criticalAt0_1Percent: 85.35, pass }, perResult: sim, roundsOfDuelsList: { rounds: history.length, perResult: seen }, convergence: { setting: "Bet on the 2x sector", exactRtp: perSector.find((s) => s.multiplier === 2).rtp, sigma, sigmaSource: "exact", points: convergence }, counts: { outcomes: sim.map((_, r) => String(r)), observed: sim, expected: sim.map((_, r) => count * chance(r)) } }, null, 2) + "\n");
console.log(`simulation        ${count.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on 47 degrees of freedom ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
