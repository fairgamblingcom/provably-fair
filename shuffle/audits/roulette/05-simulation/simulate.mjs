// Plays real HMAC rounds of Shuffle Roulette and tests the results against the exact chances. Run: node shuffle/audits/roulette/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { POCKETS, enumerate, inputsPerPocket, result } from "../../../provably-fair/roulette.mjs";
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

// The exact input count of every pocket and the exact RTP of every bet, as in 04-rtp-payouts/rtp.mjs.
const { configurations } = read("../04-rtp-payouts/payouts.json");
const counts = inputsPerPocket();
const exact = configurations.map((c) => enumerate(c, counts));
const inputs = counts.reduce((a, b) => a + b, 0);

// Simulation: real HMAC spins with a fresh random server seed, 64 hex characters as Shuffle describes its own,
// for every 1,000 nonces from 0 to 999.
// Pass or fail is one chi-squared test of all 37 pockets against the exact input counts. The z-scores per bet all
// come from the same spins, so they move together and are reported, not tested.
const started = Date.now();
const landed = new Uint32Array(POCKETS);
let serverSeed = "";
const reference = exact.find((e) => e.id === "red");
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const convergence = [];
let referencePaid = 0;
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { pocket } = result(serverSeed, "fg-simulation", n % 1000);
  landed[pocket] += 1;
  if (reference.pockets.includes(pocket)) referencePaid += reference.multiplier;
  if (n + 1 === checkpoints[convergence.length]) convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
}
let chi2 = 0;
const expectedCounts = [];
for (let o = 0; o < POCKETS; o++) {
  const expected = (rounds * counts[o]) / inputs;
  expectedCounts.push(expected);
  chi2 += (landed[o] - expected) ** 2 / expected;
}
const df = POCKETS - 1;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const simulated = exact.map((e) => {
  let won = 0;
  for (const pocket of e.pockets) won += landed[pocket];
  const winRate = won / rounds;
  const stdErr = Math.sqrt((e.chance * (1 - e.chance)) / rounds) * e.multiplier;
  return { bet: e.id, wins: won, winRate, rtp: winRate * e.multiplier, exactRtp: e.rtp, z: (winRate * e.multiplier - e.rtp) / stdErr };
});
const sigma = reference.multiplier * Math.sqrt(reference.chance * (1 - reference.chance));
save(
  new URL("simulation.json", import.meta.url),
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      pockets: [...landed],
      configurations: simulated,
      convergence: { setting: "Red", exactRtp: reference.rtp, sigma, sigmaSource: "exact", points: convergence },
      counts: { outcomes: Array.from({ length: POCKETS }, (_, o) => String(o)), observed: [...landed], expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
