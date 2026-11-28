// Plays real HMAC rounds of Shuffle Wheel and tests the results against the exact chances. Run: node shuffle/audits/wheel/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { SEGMENTS, enumerate, inputsPerSegment, multiplier, result } from "../../../provably-fair/wheel.mjs";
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

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const rounds = Number(process.argv[2] ?? 10_000_000);

// The exact input count of every segment and the exact RTP of every configuration, as in 04-rtp-payouts/rtp.mjs.
const { configurations } = read("../04-rtp-payouts/payouts.json");
const counts = Object.fromEntries(SEGMENTS.map((s) => [s, inputsPerSegment(s)]));
const inputs = counts[SEGMENTS[0]].reduce((a, b) => a + b, 0);
const exact = configurations.map((c) => enumerate(c, counts[c.segments]));

// Simulation: real HMAC spins with a fresh random server seed, 64 hex characters as Shuffle describes its own,
// for every 1,000 nonces from 0 to 999. The segment count changes from spin to spin, so every count gets a fifth of
// the rounds and every seed and nonce is used once.
// Pass or fail is one chi-squared test of all 150 segments of the five wheels against the exact input counts. The
// z-scores per configuration come from the same spins as the other risks of that wheel, so they are reported, not tested.
const started = Date.now();
const landed = Object.fromEntries(SEGMENTS.map((s) => [s, new Uint32Array(s)]));
const spins = Object.fromEntries(SEGMENTS.map((s) => [s, 0]));
let serverSeed = "";
const reference = exact.find((e) => e.segments === 30 && e.risk === "medium");
let referenceSpins = 0;
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const convergence = [];
let referencePaid = 0;
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const segments = SEGMENTS[n % SEGMENTS.length];
  const { segment } = result(serverSeed, "fg-simulation", n % 1000, { segments });
  landed[segments][segment] += 1;
  spins[segments] += 1;
  if (segments === reference.segments) {
    referenceSpins += 1;
    referencePaid += multiplier(reference, segment);
  }
  if (n + 1 === checkpoints[convergence.length]) convergence.push({ rounds: n + 1, rtp: referencePaid / referenceSpins });
}
let chi2 = 0;
let df = 0;
const outcomes = [];
const observed = [];
const expectedCounts = [];
for (const s of SEGMENTS) {
  for (let o = 0; o < s; o++) {
    const expected = (spins[s] * counts[s][o]) / inputs;
    outcomes.push(`${s} segments, segment ${o}`);
    observed.push(landed[s][o]);
    expectedCounts.push(expected);
    chi2 += (landed[s][o] - expected) ** 2 / expected;
  }
  df += s - 1;
}
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const simulated = exact.map((e) => {
  let won = 0;
  let returned = 0;
  for (let o = 0; o < e.segments; o++) {
    const m = multiplier(e, o);
    if (m > 0) won += landed[e.segments][o];
    returned += landed[e.segments][o] * Math.round(m * 100);
  }
  const rtp = returned / (spins[e.segments] * 100);
  const stdErr = Math.sqrt(e.variance / spins[e.segments]);
  return { segments: e.segments, risk: e.risk, rounds: spins[e.segments], wins: won, winRate: won / spins[e.segments], rtp, exactRtp: e.rtp, z: (rtp - e.rtp) / stdErr };
});
const sigma = Math.sqrt(reference.variance);
save(
  new URL("simulation.json", import.meta.url),
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      configurations: simulated,
      convergence: { setting: "30 segments, medium risk", exactRtp: reference.rtp, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes, observed, expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
