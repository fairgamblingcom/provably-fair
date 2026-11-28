// Plays real HMAC rounds of Shuffle Coinflip and tests the results against the exact chances. Run: node shuffle/audits/coinflip/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { MAX_COINS, RETURN, classicMultiplier, result, targetMultiplier, targetWins } from "../../../provably-fair/coinflip.mjs";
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

const rounds = Number(process.argv[2] ?? 10_000_000);

// Simulation: real HMAC rounds with a fresh random server seed, 64 hex characters as Shuffle describes its own,
// for every 1,000 nonces from 0 to 999. Every round draws 20 flips.
// Pass or fail is one chi-squared test: how often each of the 20 flips was tails, against one half. The 20 flips use
// different floats, so their statistics add up. The return of three bets is reported, not tested.
const started = Date.now();
const tails = new Uint32Array(MAX_COINS);
const reported = [{ mode: "classic", side: "HEADS" }, { mode: "target", coins: 10, min: 5, side: "TAILS" }, { mode: "continuous", sides: ["HEADS", "HEADS", "HEADS"] }];
const returned = reported.map(() => 0);
let serverSeed = "";
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))];
const convergence = [];
let referencePaid = 0;
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const { values, flips } = result(serverSeed, "fg-simulation", n % 1000, { flips: MAX_COINS });
  values.forEach((value, i) => (tails[i] += value));
  if (flips[0] === "HEADS") {
    returned[0] += classicMultiplier(1);
    referencePaid += classicMultiplier(1);
  }
  if (targetWins(flips.slice(0, 10), reported[1])) returned[1] += targetMultiplier(reported[1]);
  if (flips[0] === "HEADS" && flips[1] === "HEADS" && flips[2] === "HEADS") returned[2] += classicMultiplier(3);
  if (n + 1 === checkpoints[convergence.length]) convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
}
let chi2 = 0;
for (const count of tails) chi2 += (count - rounds / 2) ** 2 / (rounds / 2) + (rounds - count - rounds / 2) ** 2 / (rounds / 2);
const df = MAX_COINS;
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const sigma = Math.sqrt(classicMultiplier(1) ** 2 * 0.5 - RETURN ** 2);
save(
  new URL("simulation.json", import.meta.url),
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      shareTailsByFlip: [...tails].map((count) => count / rounds),
      bets: reported.map((bet, i) => ({ ...bet, rtp: returned[i] / rounds, exactRtp: RETURN })),
      convergence: { setting: "Classic, Heads", exactRtp: RETURN, sigma, sigmaSource: "exact", points: convergence },
      counts: {
        outcomes: Array.from({ length: MAX_COINS }, (_, flip) => [`flip ${flip + 1} tails`, `flip ${flip + 1} heads`]).flat(),
        observed: [...tails].flatMap((count) => [count, rounds - count]),
        expected: Array.from({ length: MAX_COINS * 2 }, () => rounds / 2),
      },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(1)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
