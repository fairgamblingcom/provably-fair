// Simulates real draws and tests how often each number is drawn with chi-squared; writes simulation.json. Usage: node rainbet/audits/keno/05-simulation/simulate.mjs [rounds, default 1,000,000]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BOARD, DRAWN, hits, result } from "../../../provably-fair/keno.mjs";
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
const { tables } = read("04-rtp-payouts/pay-tables.json");

// The chance of h hits with k picks on a board of N with 10 drawn: C(k, h) × C(N − k, 10 − h) / C(N, 10).
const C = (n, k) => { if (k < 0 || k > n) return 0n; let r = 1n; for (let i = 1n; i <= BigInt(k); i++) r = (r * (BigInt(n) - BigInt(k) + i)) / i; return r; };
const hitChance = (n, k, h) => Number(C(k, h) * C(n - k, DRAWN - h)) / Number(C(n, DRAWN));
const rtpOf = (difficulty, k) => tables[difficulty][k].reduce((a, m, h) => a + m * hitChance(BOARD[difficulty], k, h), 0);

// Simulation: real draws on the 40-number board, a fresh random server seed every 1,000 nonces. Pass or fail is one
// chi-squared test of how often each number is drawn against the uniform 10 in 40. The running RTP of Classic with the
// ten numbers 1 to 10 is recorded at about 40 checkpoints.
const started = Date.now();
const counts = new Float64Array(40);
const refPicked = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const refTable = tables.classic[10];
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(rounds / 1000, i / 39)));
const convergence = [];
let paid = 0, serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const drawn = result(serverSeed, "fg-simulation", n % 1000, "classic");
  for (const x of drawn) counts[x - 1] += 1;
  paid += refTable[hits(drawn, refPicked)];
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
}
const expected = (rounds * DRAWN) / 40;
const chi2 = counts.reduce((a, c) => a + (c - expected) ** 2 / expected, 0);
const df = 39;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
save(
  `${audit}05-simulation/simulation.json`,
  JSON.stringify(
    {
      rounds, board: 40, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass },
      convergence: { setting: "Classic, 10 picks (1 to 10)", exactRtp: rtpOf("classic", 10), sigma: Math.sqrt(refTable.reduce((a, m, h) => a + m * m * hitChance(40, 10, h), 0) - rtpOf("classic", 10) ** 2), sigmaSource: "exact", points: convergence },
      counts: { outcomes: Array.from({ length: 40 }, (_, i) => String(i + 1)), observed: [...counts], expected: Array(40).fill(expected) },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

if (!pass) process.exit(1);
