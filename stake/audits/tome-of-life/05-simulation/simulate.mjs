// Stake Tome of Life, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/tome-of-life/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FREE_SPINS, FREE_SPIN_CAP, REELS, SCATTERS_FOR_BONUS, allStops, enumerate, inputsPerIndex, quickSpin, stops } from "../../../provably-fair/tome-of-life.mjs";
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

// The exact values of step 2 for the bet on 20 lines, recomputed here.
const twenty = enumerate({ lines: 20 });
const counted = allStops({ lines: 20 });

// Simulation: real HMAC bets on 20 lines with all their free spins and a fresh random server seed every 1,000
// nonces. Pass or fail is one chi-squared test: the stop of each of the five reels of the paid spin against its
// exact input counts. The reels use different floats, so their statistics add up. The return, the share of paying
// spins, the number of bonus rounds and what a bonus pays are reported, not tested: a few rare, large wins move the
// return of even ten million bets by tenths of a percent.
const started = Date.now();
const seen = REELS.map((reel) => new Uint32Array(reel.length));
let returned = 0;
let paying = 0;
let bonuses = 0;
let freeSpins = 0;
let fromBonuses = 0;
let highest = 0;
const checkpoints = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(1000 * (rounds / 1000) ** (i / 39))))].sort((a, b) => a - b);
const convergence = [];
let nextCheckpoint = 0;
let referencePaid = 0;
let referencePaidSquared = 0;
let serverSeed = "";
for (let n = 0; n < rounds; n++) {
  if (n % 1000 === 0) serverSeed = randomBytes(32).toString("hex");
  const nonce = (n % 1000) + 1;
  const first = stops(serverSeed, "fg-simulation", nonce, 0);
  first.forEach((stop, reel) => (seen[reel][stop] += 1));
  const paid = quickSpin(first, 20, false);
  let total = paid.multiplier;
  let remaining = paid.scatters >= SCATTERS_FOR_BONUS ? FREE_SPINS : 0;
  let given = remaining;
  if (remaining) bonuses += 1;
  for (let round = 1; remaining > 0; round++) {
    remaining -= 1;
    freeSpins += 1;
    const free = quickSpin(stops(serverSeed, "fg-simulation", nonce, round), 20, true);
    total += free.multiplier;
    fromBonuses += free.multiplier;
    if (free.scatters >= SCATTERS_FOR_BONUS && given < FREE_SPIN_CAP) {
      remaining += FREE_SPINS;
      given += FREE_SPINS;
    }
  }
  returned += total;
  if (paid.multiplier > 0) paying += 1;
  if (total > highest) highest = total;
  referencePaid += total;
  referencePaidSquared += total ** 2;
  if (n + 1 === checkpoints[nextCheckpoint]) {
    convergence.push({ rounds: n + 1, rtp: referencePaid / (n + 1) });
    nextCheckpoint += 1;
  }
}
const observedCounts = [];
const expectedCounts = [];
let chi2 = 0;
let df = 0;
seen.forEach((counts) => {
  const inputs = inputsPerIndex(counts.length);
  df += counts.length - 1;
  counts.forEach((count, stop) => {
    const expected = (rounds * Number(inputs[stop])) / 2 ** 32;
    chi2 += (count - expected) ** 2 / expected;
    observedCounts.push(count);
    expectedCounts.push(expected);
  });
});
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExactRtp = twenty.rtp;
const referenceSigma = Math.sqrt(referencePaidSquared / rounds - (referencePaid / rounds) ** 2);
save(
  `${here}simulation.json`,
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      rtp: returned / rounds,
      exactRtp: twenty.rtp,
      payingSpins: paying / rounds,
      exactPayingSpins: counted.hitFrequency,
      bonusRounds: { seen: bonuses, expected: twenty.chanceOfBonus * rounds },
      freeSpinsPerBonus: { seen: freeSpins / bonuses, expected: twenty.freeSpinsPerBonus },
      payoutOfABonusInBets: { seen: fromBonuses / bonuses, expected: twenty.expectedPayoutOfABonusInBets },
      highestMultiplier: highest,
      convergence: { setting: "Bet on 20 lines with its free spins", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "simulation", points: convergence },
      counts: { observed: observedCounts, expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
