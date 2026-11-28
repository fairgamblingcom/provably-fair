// Simulates real HMAC decks and tests the 52 cards with one chi-squared test, writes simulation.json. Usage: node gamdom/audits/blackjack/05-simulation/simulate.mjs [cards]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { cardCounts, cards } from "../../../provably-fair/blackjack.mjs";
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
// A fresh random server seed every 1,000 nonces, 32 cards per nonce. Each card is floor(v / 65536 × 52) of a 16-bit
// value v, so card i has the exact chance counts[i] / 65536.
const counts = cardCounts();
const started = Date.now();
const seen = new Array(52).fill(0);
let serverSeed = "";
let n = 0;
for (; n * 32 < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  for (const c of cards(serverSeed, "fg-simulation", (n % 1000) + 1)) seen[c.index] += 1;
}
const total = n * 32;
let chi2 = 0;
for (let i = 0; i < 52; i++) chi2 += (seen[i] - (total * counts[i]) / 65536) ** 2 / ((total * counts[i]) / 65536);
const pass = chi2 < 86.66; // 0.1 % critical value of chi-squared with 51 degrees of freedom
save(`${audit}05-simulation/simulation.json`, JSON.stringify({ cards: total, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df: 51, criticalAt0_1Percent: 86.66, pass }, perCard: seen }, null, 2) + "\n");
console.log(`simulation        ${total.toLocaleString("en-US")} cards, chi-squared ${chi2.toFixed(1)} on 51 degrees of freedom ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
