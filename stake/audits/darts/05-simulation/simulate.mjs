// Stake Darts, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/darts/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BOARDS, DIFFICULTIES, SECTORS, enumerate, inputsPerIndex, result, zoneOf } from "../../../provably-fair/darts.mjs";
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
const exact = DIFFICULTIES.map((difficulty) => enumerate({ difficulty }));

// Simulation: real HMAC rounds and a fresh random server seed every 1,000 nonces. Pass or fail is one chi-squared
// test: the sector of the rotation, 18 sectors against their exact input counts, and the distance sorted into 20
// rings of equal area, each with the chance 1/20. The two use different floats, so their statistics add up. The
// return of every difficulty is reported, not tested.
const started = Date.now();
const RINGS = 20;
const sectorSeen = new Uint32Array(SECTORS);
const ringSeen = new Uint32Array(RINGS);
const returned = DIFFICULTIES.map(() => 0);
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const round = result(serverSeed, "fg-simulation", (n % 1000) + 1, { difficulty: "easy" });
  sectorSeen[Math.floor(round.rotation * SECTORS)] += 1;
  ringSeen[Math.floor(round.floats[1] * RINGS)] += 1;
  DIFFICULTIES.forEach((difficulty, i) => (returned[i] += BOARDS[difficulty].multipliers[zoneOf(difficulty, round.rotation, round.distance)]));
  referencePaid += BOARDS.easy.multipliers[zoneOf("easy", round.rotation, round.distance)];
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const sectorInputs = inputsPerIndex(SECTORS);
const ringInputs = inputsPerIndex(RINGS);
const expectedCounts = [];
let chi2 = 0;
sectorSeen.forEach((count, i) => {
  const expected = (rounds * Number(sectorInputs[i])) / 2 ** 32;
  chi2 += (count - expected) ** 2 / expected;
  expectedCounts.push(expected);
});
ringSeen.forEach((count, i) => {
  const expected = (rounds * Number(ringInputs[i])) / 2 ** 32;
  chi2 += (count - expected) ** 2 / expected;
  expectedCounts.push(expected);
});
const df = SECTORS - 1 + RINGS - 1;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExactRtp = exact[DIFFICULTIES.indexOf("easy")].rtp;
const referenceSigma = Math.sqrt(exact[DIFFICULTIES.indexOf("easy")].zones.reduce((s, m) => s + m.chance * m.multiplier ** 2, 0) - referenceExactRtp ** 2);
save(
  `${here}simulation.json`,
  JSON.stringify({ rounds, seconds: (Date.now() - started) / 1000, chiSquared: { statistic: chi2, df, z, pass }, difficulties: DIFFICULTIES.map((difficulty, i) => ({ difficulty, rtp: returned[i] / rounds, exactRtp: exact[i].rtp })), convergence: { setting: "Easy difficulty", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "exact", points: convergence }, counts: { outcomes: [...Array.from({ length: SECTORS }, (_, i) => `sector ${i + 1}`), ...Array.from({ length: RINGS }, (_, i) => `ring ${i + 1}`)], observed: [...sectorSeen, ...ringSeen], expected: expectedCounts } }, null, 2) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
