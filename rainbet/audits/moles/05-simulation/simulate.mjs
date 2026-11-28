// Simulates round 1 with 3 moles and tests the 35 sets of holes with chi-squared; writes simulation.json. Usage: node rainbet/audits/moles/05-simulation/simulate.mjs [rounds, default 1,000,000]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { moleHoles } from "../../../provably-fair/moles.mjs";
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
const CAP = 1_000_000;

// The multiplier after round r with k moles: min((7/k)^(r-1) * 7 * 0.96 / k, 1,000,000), rounded down to two
// decimals. Exact in integers: floor(96 * 7^r / k^r) hundredths.
const uncapped = (k, r) => (96n * 7n ** BigInt(r)) / BigInt(k) ** BigInt(r);
const multiplier = (k, r) => { const c = uncapped(k, r); return c > BigInt(CAP) * 100n ? CAP : Number(c) / 100; };

// Simulation of round 1 with 3 moles: real draws, a fresh random server seed every 1,000 nonces. Outcome = the set of
// three holes (35 sets, each 1/35), one chi-squared test. Running RTP of picking hole 0 and cashing out after round 1.
const started = Date.now();
const sets = [];
for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) for (let c = b + 1; c < 7; c++) sets.push([a, b, c].join("-"));
const counts = new Float64Array(35);
const mRef = multiplier(3, 1), pRef = 3 / 7;
const exactRef = mRef * pRef;
const sigma = mRef * Math.sqrt(pRef * (1 - pRef));
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(rounds / 1000, i / 39)));
const convergence = [];
let paid = 0, serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const h = moleHoles(serverSeed, "fg-simulation", n % 1000, 1, 3);
  counts[sets.indexOf([...h].sort((x, y) => x - y).join("-"))] += 1;
  if (h.includes(0)) paid += mRef;
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
}
const expected = Array.from({ length: 35 }, () => rounds / 35);
let chi2 = 0;
counts.forEach((c, i) => { chi2 += (c - expected[i]) ** 2 / expected[i]; });
const df = 34;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
save(
  `${audit}05-simulation/simulation.json`,
  JSON.stringify(
    {
      rounds, moles: 3, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass },
      convergence: { setting: "3 moles, pick hole 0, cash out after round 1 (2.24x)", exactRtp: exactRef, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes: sets.map((s) => `holes ${s}`), observed: [...counts], expected },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

if (!pass) process.exit(1);
