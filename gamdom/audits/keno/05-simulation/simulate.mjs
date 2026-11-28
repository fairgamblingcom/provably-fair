// Simulates real HMAC draws, tests the first number with one chi-squared test and tracks the RTP of Classic with 5 numbers, writes simulation.json. Usage: node gamdom/audits/keno/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FIELD, TABLES, enumerate, hitChance, hits, result } from "../../../provably-fair/keno.mjs";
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

// Reference setting for the convergence curve: Classic, 5 numbers picked (1 to 5), the payout of every round summed.
// Simulation: the first drawn number against the exact 16-bit counts of floor(v / 65536 × 40), and every number's
// share of all draws, which a fair draw makes 1/4.
const counts = new Array(FIELD).fill(0);
for (let v = 0; v < 65536; v++) counts[Math.floor((v / 65536) * FIELD)] += 1;
const started = Date.now();
const first = new Array(FIELD).fill(0);
const any = new Array(FIELD).fill(0);
const CHECKPOINTS = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const picked = [1, 2, 3, 4, 5];
const table = TABLES.classic[5];
let paid = 0;
let next = 0;
const convergence = [];
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { drawn } = result(serverSeed, "fg-simulation", (n % 1000) + 1);
  first[drawn[0] - 1] += 1;
  for (const d of drawn) any[d - 1] += 1;
  paid += table[hits(picked, drawn)];
  if (n + 1 === CHECKPOINTS[next]) {
    convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
    next += 1;
  }
}
const expectedCounts = counts.map((c) => (rounds * c) / 65536);
let chi2 = 0;
for (let i = 0; i < FIELD; i++) chi2 += (first[i] - (rounds * counts[i]) / 65536) ** 2 / ((rounds * counts[i]) / 65536);
const pass = chi2 < 72.05; // 0.1 % critical value of chi-squared with 39 degrees of freedom
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, firstNumber: { chiSquared: chi2, df: 39, criticalAt0_1Percent: 72.05, pass }, shareDrawn: any.map((x) => x / rounds), convergence: { setting: "Classic, 5 numbers picked", exactRtp: enumerate("classic", 5).rtp, sigma: Math.sqrt(table.reduce((sum, m, h) => sum + hitChance(5, h) * m ** 2, 0) - enumerate("classic", 5).rtp ** 2), sigmaSource: "exact", points: convergence }, counts: { outcomes: Array.from({ length: FIELD }, (_, i) => String(i + 1)), observed: first, expected: expectedCounts } }, null, 2) + "\n");
console.log(`simulation        ${rounds.toLocaleString("en-US")} draws, chi-squared ${chi2.toFixed(1)} on 39 degrees of freedom ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
