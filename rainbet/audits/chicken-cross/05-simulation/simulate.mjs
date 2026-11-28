// Simulates real hidden multipliers on Easy and tests the lanes reached with chi-squared; writes simulation.json. Usage: node rainbet/audits/chicken-cross/05-simulation/simulate.mjs [rounds, default 1,000,000]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chickenCross, difficulties, survivalMultiplier, toString, winCount } from "../../../provably-fair/chicken-cross.mjs";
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
const lanes = Object.fromEntries(Object.entries(difficulties).map(([d, { maxRounds }]) => [d, Array.from({ length: maxRounds }, (_, i) => Number(toString(survivalMultiplier(d, i + 1))))]));

// Simulation on Easy: real hidden multipliers, a fresh random server seed every 1,000 nonces. Outcome k = the
// number of Easy lanes the hidden multiplier reaches (0 to 24), chi-squared against the exact chances (outcomes with
// fewer than 5 expected rounds left out). Running RTP of cashing out after ten lanes on Easy (1.60x).
const started = Date.now();
const easy = lanes.easy;
const chance = easy.map((_, i) => { const [w, T] = winCount("easy", i + 1); return w / T; });
const pOf = (k) => (k === 0 ? 1 : chance[k - 1]) - (k === easy.length ? 0 : chance[k]);
const counts = new Float64Array(easy.length + 1);
const mRef = easy[9], pRef = chance[9];
const exactRef = mRef * pRef;
const sigma = mRef * Math.sqrt(pRef * (1 - pRef));
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(rounds / 1000, i / 39)));
const convergence = [];
let paid = 0, serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const hidden = Number(chickenCross(serverSeed, "fg-simulation", n % 1000, "easy", 1).hiddenMultiplier);
  let k = 0;
  while (k < easy.length && hidden >= easy[k]) k += 1;
  counts[k] += 1;
  if (k >= 10) paid += mRef;
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
}
const expected = Array.from({ length: easy.length + 1 }, (_, k) => rounds * pOf(k));
let chi2 = 0, df = -1;
counts.forEach((c, k) => { if (expected[k] >= 5) { chi2 += (c - expected[k]) ** 2 / expected[k]; df += 1; } });
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
save(
  `${audit}05-simulation/simulation.json`,
  JSON.stringify(
    {
      rounds, risk: "easy", seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass },
      convergence: { setting: "Easy, cash out after ten lanes (1.60x)", exactRtp: exactRef, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes: Array.from({ length: easy.length + 1 }, (_, k) => `${k} lanes reached`), observed: [...counts], expected },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

if (!pass) process.exit(1);
