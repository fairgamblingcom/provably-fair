// Simulates the card of round 1 and tests the 52 cards with chi-squared; writes simulation.json. Usage: node rainbet/audits/hilo/05-simulation/simulate.mjs [rounds, default 1,000,000]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { hiloCardIndex } from "../../../provably-fair/hilo.mjs";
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
const EDGE = "0.96";

// The multiplier as the server computes it: the fair factor 13 / d with 20 decimals (rounded half up), times 0.96 on
// the first guess, rounded half up to two decimals.
const factorString = (d) => { const q = ((13n * 10n ** 21n) / BigInt(d) + 5n) / 10n; return `${q / 10n ** 20n}.${String(q % 10n ** 20n).padStart(20, "0")}`; };
const decMul = (a, b) => {
  const [ai, af = ""] = a.split("."), [bi, bf = ""] = b.split(".");
  const s = (BigInt(ai + af) * BigInt(bi + bf)).toString().padStart(af.length + bf.length + 1, "0");
  const k = af.length + bf.length;
  return k ? `${s.slice(0, s.length - k)}.${s.slice(s.length - k)}` : s;
};
const halfUp2 = (x) => { const [i, f = ""] = x.split("."); let c = BigInt(i + (f + "00").slice(0, 2)); if ((f[2] ?? "0") >= "5") c += 1n; return Number(c) / 100; };
const multiplier = (d, previous) => {
  let r = factorString(d);
  if (previous === 1) r = decMul(r, EDGE);
  return halfUp2(decMul(r, String(previous)));
};
const cards = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K"];

// Simulation: the card of round 1 with a fresh random server seed every 1,000 nonces, one chi-squared test over the
// 52 cards. Running RTP of a lower-same guess on a start card 9 (wins on A to 9, pays 1.39x).
const started = Date.now();
const counts = new Float64Array(52);
const mRef = multiplier(9, 1), p = 9 / 13;
const exactRef = mRef * p;
const sigma = mRef * Math.sqrt(p * (1 - p));
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(rounds / 1000, i / 39)));
const convergence = [];
let paid = 0, serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const k = hiloCardIndex(serverSeed, "fg-simulation", n % 1000, 1);
  counts[k] += 1;
  if ((k % 13) + 1 <= 9) paid += mRef;
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paid / (n + 1) });
}
const expected = Array.from({ length: 52 }, () => rounds / 52);
let chi2 = 0;
counts.forEach((c, k) => { chi2 += (c - expected[k]) ** 2 / expected[k]; });
const df = 51;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const suits = ["c", "d", "h", "s"];
save(
  `${audit}05-simulation/simulation.json`,
  JSON.stringify(
    {
      rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass },
      convergence: { setting: "Lower or same on a start card 9 (1.39x)", exactRtp: exactRef, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes: Array.from({ length: 52 }, (_, k) => cards[k % 13] + suits[Math.floor(k / 13)]), observed: [...counts], expected },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

if (!pass) process.exit(1);
