// Simulates real HMAC spins from the empty state, tests the symbols with one chi-squared test and tracks the return of one spin, writes simulation.json. Usage: node gamdom/audits/twist/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BONUS_MULTIPLIERS, ORDER, TABLE, applySymbol, potential, spin } from "../../../provably-fair/twist.mjs";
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
const rounds = Number(process.argv[2] ?? 10_000_000);

// Simulation: the symbol of a spin from the empty state against its weights.
const w = TABLE["000"];
// Reference setting for the convergence curve: one spin from the empty state, what it adds to the bank or pays at once
// (a bonus counts with its drawn 100 to 500), summed over every spin of the loop below.
const CHECKPOINTS = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const empty = { planet: 0, sun: 0, moon: 0 };
// Exact mean of one spin from the empty state, as in 04-rtp-payouts/rtp.mjs: every symbol's weight times what it adds
// to the bank or pays at once, a bonus at its average of 100 to 500.
const emptyMean = ORDER.reduce((ev, symbol, i) => {
  const { next, bounce, bonusTriggered } = applySymbol(symbol, empty);
  let m = bounce ? bounce.multiplier : potential(next) - potential(empty);
  if (bonusTriggered) m = BONUS_MULTIPLIERS.reduce((a, b) => a + b, 0) / BONUS_MULTIPLIERS.length + potential(next) - potential(empty);
  return ev + (w[i] / 1e6) * m;
}, 0);
// Exact standard deviation of one spin from the empty state: second moment over the symbols (a bonus adds its drawn 100 to 500), minus the squared mean.
const emptySecondMoment = ORDER.reduce((sum, symbol, i) => {
  const { next, bounce, bonusTriggered } = applySymbol(symbol, empty);
  const d = bounce ? bounce.multiplier : potential(next) - potential(empty);
  const x2 = bonusTriggered ? BONUS_MULTIPLIERS.reduce((t, b) => t + (b + potential(next) - potential(empty)) ** 2, 0) / BONUS_MULTIPLIERS.length : d ** 2;
  return sum + (w[i] / 1e6) * x2;
}, 0);
let paid = 0;
let next = 0;
const convergence = [];

const started = Date.now();
const seen = [0, 0, 0, 0, 0];
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const s = spin(serverSeed, "fg-simulation", (n % 1000) + 1, empty);
  seen[ORDER.indexOf(s.symbol)] += 1;
  paid += s.bonus ? s.bonus.multiplier + potential(s.after) - potential(empty) : s.bounce ? s.bounce.multiplier : potential(s.after) - potential(empty);
  if (n + 1 === CHECKPOINTS[next]) {
    convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
    next += 1;
  }
}
let chi2 = 0;
for (let i = 0; i < 5; i++) chi2 += (seen[i] - (rounds * w[i]) / 1e6) ** 2 / ((rounds * w[i]) / 1e6);
const pass = chi2 < 18.47; // 0.1 % critical value of chi-squared with 4 degrees of freedom
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df: 4, criticalAt0_1Percent: 18.47, pass }, symbols: Object.fromEntries(ORDER.map((s, i) => [s, seen[i]])), convergence: { setting: "One spin from the empty state", exactRtp: emptyMean, sigma: Math.sqrt(emptySecondMoment - emptyMean ** 2), sigmaSource: "exact", points: convergence }, counts: { outcomes: ORDER, observed: seen, expected: w.map((x) => (rounds * x) / 1e6) } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} spins, chi-squared ${chi2.toFixed(1)} on 4 degrees of freedom ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
