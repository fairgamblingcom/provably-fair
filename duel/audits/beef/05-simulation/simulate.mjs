// Simulates Beef rounds with real HMAC draws and tests the death point position against 1/20 (chi-squared). Run: node duel/audits/beef/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deathStep, survival } from "../../../provably-fair/beef.mjs";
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
const config = read("04-rtp-payouts/payout-tables.json");
const level = { easy: "1", medium: "2", hard: "3", extreme: "4" };
const table = (d, s) => Number(config.payoutTables[level[d]][s - 1]);

// A fresh random server seed every 1,000 nonces, client seed "fg-simulation". The return of cashing out at Easy step 10
// is tracked at 40 log-spaced checkpoints.
const started = Date.now();
const seen = new Array(20).fill(0);
const REF_STEP = 10;
const refPayout = table("easy", REF_STEP);
const checkpoints = Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39)));
const convergence = [];
let paidOut = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const dp = deathStep(serverSeed, "fg-simulation", n % 1000, "easy");
  seen[dp - 1] += 1;
  if (dp > REF_STEP) paidOut += refPayout;
  while (checkpoints.length && n + 1 === checkpoints[0]) convergence.push({ rounds: checkpoints.shift(), rtp: paidOut / (n + 1) });
}
// Chi-squared of the 20 positions against rounds/20 each; 43.82 is the 0.1 % critical value at 19 degrees of freedom.
let chi2 = 0;
for (const s of seen) chi2 += (s - rounds / 20) ** 2 / (rounds / 20);
const pass = chi2 < 43.82;
const refChance = survival("easy", REF_STEP);
const sigma = refPayout * Math.sqrt(refChance * (1 - refChance));
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, test: "position of the one death point at Easy against 1/20", chiSquared: { statistic: chi2, df: 19, criticalAt0_1Percent: 43.82, pass }, perPosition: seen, convergence: { setting: `Easy, cash out at step ${REF_STEP}`, exactRtp: refPayout * survival("easy", REF_STEP), sigma, sigmaSource: "exact", points: convergence }, counts: { outcomes: seen.map((_, i) => String(i + 1)), observed: seen, expected: seen.map(() => rounds / 20) } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on 19 degrees of freedom ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
