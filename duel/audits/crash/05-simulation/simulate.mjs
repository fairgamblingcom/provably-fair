// Tests the crash points of the 5,013 finished rounds of Duel's history against the chances of the formula (chi-squared). Run: node duel/audits/crash/05-simulation/simulate.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { drandText, reach } from "../../../provably-fair/crash.mjs";
import { writeSimulationChart } from "../../../../simulation-chart.mjs";

// Draws the charts next to simulation.json when the run ends.
process.on("exit", () => writeSimulationChart(new URL("simulation.json", import.meta.url)));

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));

// No random rounds here: Duel's real history is the sample.
const history = read("02-rng/history-rounds.json").rounds;
// How many of the 48 drand bytes turn into U+FFFD when the code reads them as text.
const replaced = history.map((r) => [...drandText(r.drandValue)].filter((ch) => ch === "�").length);
const meanReplaced = replaced.reduce((a, b) => a + b, 0) / replaced.length;

// Nine bins of the crash point; the expected share of a bin is reach(from) - reach(to). 26.12 is the 0.1 % critical
// value at 8 degrees of freedom.
const edges = [1, 1.01, 1.2, 1.5, 2, 3, 5, 10, 100, Infinity];
let chi2 = 0;
const bins = [];
const ms = history.map((r) => r.multiplier);
for (let i = 0; i < edges.length - 1; i++) {
  const p = reach(edges[i]) - (edges[i + 1] === Infinity ? 0 : reach(edges[i + 1]));
  const o = ms.filter((m) => m >= edges[i] && m < edges[i + 1]).length;
  chi2 += (o - p * ms.length) ** 2 / (p * ms.length);
  bins.push({ from: edges[i], to: edges[i + 1] === Infinity ? null : edges[i + 1], observed: o, expected: p * ms.length });
}
const pass = chi2 < 26.12;
writeFileSync(`${audit}05-simulation/simulation.json`, JSON.stringify({ test: "the 5,013 finished rounds of Duel's history against the chances of the formula", bins, chiSquared: { statistic: chi2, df: 8, criticalAt0_1Percent: 26.12, pass }, drandBytesReplacedByU_FFFD: { mean: meanReplaced, of: 48 } }, null, 2) + "\n");
console.log(`distribution      chi-squared ${chi2.toFixed(2)} on 8 degrees of freedom ${pass ? "PASS" : "FAIL"}; on average ${meanReplaced.toFixed(1)} of the 48 drand bytes become U+FFFD`);
process.exit(pass ? 0 : 1);
