// Simulates Mines boards with real HMAC draws and tests the position of 3 mines over the 25 tiles (chi-squared). Run: node duel/audits/mines/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FIELD, chance, mines, multiplier } from "../../../provably-fair/mines.mjs";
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
const rounds = Number(process.argv[2] ?? 1_000_000);

// A fresh random server seed every 1,000 nonces, client seed "fg-simulation", boards of 3 mines. With an even shuffle
// each tile is a mine in 3 of 25 boards. The return of picking tiles 1 to 3 is tracked at 40 log-spaced checkpoints.
const started = Date.now();
const seen = new Array(FIELD).fill(0);
const REF_PICKS = [0, 1, 2];
const refPayout = multiplier(3, REF_PICKS.length);
const checkpoints = Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39)));
const convergence = [];
let paidOut = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const board = mines(serverSeed, "fg-simulation", n % 1000, 3);
  for (const p of board) seen[p] += 1;
  if (!REF_PICKS.some((t) => board.includes(t))) paidOut += refPayout;
  while (checkpoints.length && n + 1 === checkpoints[0]) convergence.push({ rounds: checkpoints.shift(), rtp: paidOut / (n + 1) });
}
// 51.18 is the 0.1 % critical value of chi-squared at 24 degrees of freedom.
let chi2 = 0;
const expected = (rounds * 3) / FIELD;
for (let i = 0; i < FIELD; i++) chi2 += (seen[i] - expected) ** 2 / expected;
const pass = chi2 < 51.18;
const refChance = chance(3, REF_PICKS.length);
const sigma = refPayout * Math.sqrt(refChance * (1 - refChance));
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df: 24, criticalAt0_1Percent: 51.18, pass }, perTile: seen, convergence: { setting: "3 mines, 3 picks (tiles 1 to 3)", exactRtp: chance(3, REF_PICKS.length) * refPayout, sigma, sigmaSource: "exact", points: convergence }, counts: { outcomes: seen.map((_, i) => String(i + 1)), observed: seen, expected: seen.map(() => expected) } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} boards, chi-squared ${chi2.toFixed(1)} on 24 degrees of freedom ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
