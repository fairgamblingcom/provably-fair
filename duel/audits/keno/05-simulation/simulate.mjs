// Simulates Keno draws with real HMAC draws and tests how often each of the 40 numbers is drawn (chi-squared). Run: node duel/audits/keno/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { drawn, hitChance, hits, rtp } from "../../../provably-fair/keno.mjs";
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
const rounds = Number(process.argv[2] ?? 300_000);
const M = read("04-rtp-payouts/multipliers.json").multipliers;

// A fresh random server seed every 1,000 nonces, client seed "fg-simulation". Every draw of 10 numbers counts toward
// the 40 numbers; the return of Classic with the numbers 1 to 10 is tracked at 40 log-spaced checkpoints.
const started = Date.now();
const seen = new Array(40).fill(0);
const REF_RISK = "CLASSIC";
const REF_PICKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const refRow = M[REF_RISK][REF_PICKS.length];
const checkpoints = Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39)));
const convergence = [];
let paidOut = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const draw = drawn(serverSeed, "fg-simulation", n % 1000);
  for (const x of draw) seen[x - 1] += 1;
  paidOut += Number(refRow[hits(REF_PICKS, draw)]);
  while (checkpoints.length && n + 1 === checkpoints[0]) convergence.push({ rounds: checkpoints.shift(), rtp: paidOut / (n + 1) });
}
// Each number is drawn in 10 of 40 = 1/4 of the rounds; 72.05 is the 0.1 % critical value at 39 degrees of freedom.
let chi2 = 0;
const expected = rounds / 4;
for (let i = 0; i < 40; i++) chi2 += (seen[i] - expected) ** 2 / expected;
const pass = chi2 < 72.05;
const sigma = Math.sqrt(refRow.reduce((s, m, h) => s + hitChance(refRow.length - 1, h) * Number(m) ** 2, 0) - rtp(refRow) ** 2);
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df: 39, criticalAt0_1Percent: 72.05, pass }, perNumber: seen, convergence: { setting: "Classic, 10 numbers (1 to 10)", exactRtp: rtp(refRow), sigma, sigmaSource: "exact", points: convergence }, counts: { outcomes: seen.map((_, i) => String(i + 1)), observed: seen, expected: seen.map(() => expected) } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} draws, chi-squared ${chi2.toFixed(1)} on 39 degrees of freedom ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
