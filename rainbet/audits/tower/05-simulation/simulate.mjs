// Simulates real rows on Easy and tests the rows climbed with chi-squared; writes simulation.json. Usage: node rainbet/audits/tower/05-simulation/simulate.mjs [rounds, default 1,000,000]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tower } from "../../../provably-fair/tower.mjs";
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
const { ladder } = read("04-rtp-payouts/ladder.json");

// Simulation on Easy: real rows, a fresh random server seed every 1,000 nonces, the player always picks the leftmost
// tile. Outcome k = rows climbed before the trap (0 to 7) or 8 for all eight. Chi-squared against (3/4)^k * 1/4.
// Running RTP of cashing out after eight rows on Easy.
const started = Date.now();
const p = 3 / 4;
const counts = new Float64Array(9);
const mRef = ladder.easy[7];
const exactRef = mRef * p ** 8;
const sigma = Math.sqrt(mRef ** 2 * p ** 8 - exactRef ** 2);
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(rounds / 1000, i / 39)));
const convergence = [];
let paid = 0, serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  let k = 0;
  while (k < 8 && tower(serverSeed, "fg-simulation", n % 1000, "easy", k + 1)[0]) k += 1;
  counts[k] += 1;
  if (k === 8) paid += mRef;
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
}
const expected = Array.from({ length: 9 }, (_, k) => rounds * (k < 8 ? p ** k * (1 - p) : p ** 8));
let chi2 = 0;
counts.forEach((c, k) => { chi2 += (c - expected[k]) ** 2 / expected[k]; });
const df = 8;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
save(
  `${audit}05-simulation/simulation.json`,
  JSON.stringify(
    {
      rounds, risk: "easy", seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass },
      convergence: { setting: "Easy, cash out after eight rows", exactRtp: exactRef, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes: Array.from({ length: 9 }, (_, k) => (k < 8 ? `trap in row ${k + 1}` : "all eight rows")), observed: [...counts], expected },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

if (!pass) process.exit(1);
