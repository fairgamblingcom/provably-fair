// Simulates real house hands and tests them against 1/3 each with chi-squared; writes simulation.json. Usage: node rainbet/audits/rock-paper-scissors/05-simulation/simulate.mjs [rounds, default 1,000,000]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { houseHand } from "../../../provably-fair/rock-paper-scissors.mjs";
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
const { maxMultiplier } = read("04-rtp-payouts/multiplier-rule.json");

// After w wins the multiplier is 1.96 * 2^(w - 1), at most 10,000x. Exact in hundredths: 196 * 2^(w - 1).
const multiplier = (w) => (w === 0 ? 0 : Math.min((196 * 2 ** (w - 1)) / 100, maxMultiplier));
const beats = { R: "S", P: "R", S: "P" };
const outcome = (player, house) => (player === house ? "draw" : beats[player] === house ? "win" : "lose");

// Simulation: real house hands, a fresh random server seed every 1,000 nonces, the player always plays rock and
// cashes out after one win. One chi-squared test of every house hand drawn against 1/3 each. Running RTP of "cash out
// after one win" (1.96x with chance 1/2, exact sigma 0.98).
const started = Date.now();
const counts = { R: 0, P: 0, S: 0 };
const exactRef = multiplier(1) * 0.5;
const sigma = Math.sqrt(multiplier(1) ** 2 * 0.5 - exactRef ** 2);
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(rounds / 1000, i / 39)));
const convergence = [];
let paid = 0, serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  for (let r = 1; ; r++) {
    const h = houseHand(serverSeed, "fg-simulation", n % 1000, r);
    counts[h] += 1;
    const o = outcome("R", h);
    if (o === "win") { paid += multiplier(1); break; }
    if (o === "lose") break;
  }
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
}
const total = counts.R + counts.P + counts.S;
const outcomes = ["R", "P", "S"];
const expected = outcomes.map(() => total / 3);
const chi2 = outcomes.reduce((a, o, i) => a + (counts[o] - expected[i]) ** 2 / expected[i], 0);
const df = 2;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
save(
  `${audit}05-simulation/simulation.json`,
  JSON.stringify(
    {
      rounds, houseHandsDrawn: total, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass },
      convergence: { setting: "Rock every round, cash out after one win (1.96x)", exactRtp: exactRef, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes: ["house rock", "house paper", "house scissors"], observed: outcomes.map((o) => counts[o]), expected },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} bets (${total.toLocaleString("en-US")} house hands), chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

if (!pass) process.exit(1);
