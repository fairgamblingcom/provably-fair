// Simulates real mine placements on 25 tiles and tests each tile with chi-squared; writes simulation.json. Usage: node rainbet/audits/mines/05-simulation/simulate.mjs [rounds, default 1,000,000]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { mines } from "../../../provably-fair/mines.mjs";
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
const EDGE = 0.96;
const C = (n, k) => { let r = 1n; for (let i = 1n; i <= BigInt(k); i++) r = (r * (BigInt(n) - BigInt(k) + i)) / i; return r; };
// The multiplier after k safe tiles: 0.96 × C(n, k) / C(n − m, k). The chance of k safe tiles: C(n − m, k) / C(n, k).
const multiplier = (n, m, k) => (EDGE * Number(C(n, k))) / Number(C(n - m, k));
const survive = (n, m, k) => Number(C(n - m, k)) / Number(C(n, k));

// Simulation: real mine placements on 25 tiles with 3 mines, a fresh random server seed every 1,000 nonces. Pass or
// fail is one chi-squared test of how often each tile holds a mine against the uniform 3 in 25. Reference setting for
// the running RTP: 25 tiles, 3 mines, picks on tiles 0 to 4 (five safe tiles needed).
const started = Date.now();
const counts = new Float64Array(25);
const refPicks = [0, 1, 2, 3, 4], refMult = multiplier(25, 3, 5), refChance = survive(25, 3, 5);
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(rounds / 1000, i / 39)));
const convergence = [];
let paid = 0, serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const placed = mines(serverSeed, "fg-simulation", n % 1000, 25, 3);
  for (const t of placed) counts[t] += 1;
  if (!refPicks.some((t) => placed.includes(t))) paid += refMult;
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
}
const expected = (rounds * 3) / 25;
const chi2 = counts.reduce((a, c) => a + (c - expected) ** 2 / expected, 0);
const df = 24;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
save(
  `${audit}05-simulation/simulation.json`,
  JSON.stringify(
    {
      rounds, grid: 25, mines: 3, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass },
      convergence: { setting: "25 tiles, 3 mines, 5 picks (tiles 0 to 4)", exactRtp: refChance * refMult, sigma: refMult * Math.sqrt(refChance * (1 - refChance)), sigmaSource: "exact", points: convergence },
      counts: { outcomes: Array.from({ length: 25 }, (_, i) => `tile ${i}`), observed: [...counts], expected: Array(25).fill(expected) },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

if (!pass) process.exit(1);
