// Stake Wheel, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/wheel/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PAYOUTS, RISKS, SEGMENTS, enumerate, inputsPerIndex, result } from "../../../provably-fair/wheel.mjs";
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

const here = fileURLToPath(new URL(".", import.meta.url));
const rounds = Number(process.argv[2] ?? 10_000_000);

// The exact chances of step 2, recomputed here.
const settings = SEGMENTS.flatMap((segments) => RISKS.map((risk) => ({ segments, risk })));
const exact = settings.map(enumerate);

// Simulation: real HMAC rounds and a fresh random server seed every 1,000 nonces. Every round is read at all five
// wheel sizes, which use the same float. Pass or fail is one chi-squared test: the segment at 50 segments against
// its exact input counts. The return per setting is reported, not tested.
const started = Date.now();
const returned = settings.map(() => 0);
const seen = new Uint32Array(50);
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
const referenceIndex = settings.findIndex((s) => s.segments === 50 && s.risk === "low");
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { float, index } = result(serverSeed, "fg-simulation", (n % 1000) + 1, { segments: 50, risk: "low" });
  seen[index] += 1;
  settings.forEach((s, i) => {
    const paid = PAYOUTS[s.segments][s.risk][Math.floor(float * s.segments)];
    returned[i] += paid;
    if (i === referenceIndex) referencePaid += paid;
  });
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const inputs = inputsPerIndex(50);
const expectedCounts = [];
let chi2 = 0;
seen.forEach((count, index) => {
  const expected = (rounds * Number(inputs[index])) / 2 ** 32;
  chi2 += (count - expected) ** 2 / expected;
  expectedCounts.push(expected);
});
const df = 49;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExactRtp = exact[referenceIndex].rtp;
const referenceSigma = Math.sqrt(exact[referenceIndex].multipliers.reduce((s, m) => s + m.chance * m.multiplier ** 2, 0) - referenceExactRtp ** 2);
save(
  `${here}simulation.json`,
  JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, settings: settings.map((s, i) => ({ ...s, rtp: returned[i] / rounds, exactRtp: exact[i].rtp })), convergence: { setting: "50 segments, low risk", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { outcomes: Array.from({ length: 50 }, (_, i) => `segment ${i + 1}`), observed: Array.from(seen), expected: expectedCounts } }, null, 2) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
