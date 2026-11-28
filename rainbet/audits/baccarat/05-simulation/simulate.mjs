// Simulates real deals and tests the winner against the exact chances with chi-squared; writes simulation.json. Usage: node rainbet/audits/baccarat/05-simulation/simulate.mjs [rounds, default 1,000,000]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { result } from "../../../provably-fair/baccarat.mjs";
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
// The exact chances and RTP from 04-rtp-payouts/enumeration.json, written by rtp.mjs.
const { chances: P, rtp } = read("04-rtp-payouts/enumeration.json");

// Simulation: real deals, a fresh random server seed every 1,000 nonces. Chi-squared of the winner against the exact
// chances. Running RTP of Player 1:1 with ties pushed.
const started = Date.now();
const counts = { player: 0, banker: 0, tie: 0 };
const exactRef = rtp.player;
const sigma = Math.sqrt(4 * P.player + P.tie - exactRef ** 2);
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(rounds / 1000, i / 39)));
const convergence = [];
let paid = 0, serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const w = result(serverSeed, "fg-simulation", n % 1000).winner;
  counts[w] += 1;
  paid += w === "player" ? 2 : w === "tie" ? 1 : 0;
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
}
const outcomes = ["player", "banker", "tie"];
const expected = outcomes.map((o) => rounds * P[o]);
const chi2 = outcomes.reduce((a, o, i) => a + (counts[o] - expected[i]) ** 2 / expected[i], 0);
const df = 2;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
save(
  `${audit}05-simulation/simulation.json`,
  JSON.stringify(
    {
      rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass },
      convergence: { setting: "Player 1:1, ties pushed", exactRtp: exactRef, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes: outcomes.map((o) => `${o} wins`), observed: outcomes.map((o) => counts[o]), expected },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

if (!pass) process.exit(1);
