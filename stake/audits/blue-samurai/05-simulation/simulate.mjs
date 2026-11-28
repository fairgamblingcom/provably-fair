// Stake Blue Samurai, step 3 of 3: simulated rounds tested against the exact chances. Run: node stake/audits/blue-samurai/05-simulation/simulate.mjs [rounds]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BONUS_SPINS, BONUS_SPIN_CAP, POSITIONS, ROWS, SPECIAL_PAYS, SPECIAL_POSITIONS, SPECIAL_SPINS, SYMBOLS, enumerate, inputsPerSymbol, quickRound, roundFloats, symbolOf } from "../../../provably-fair/blue-samurai.mjs";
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
const exact = enumerate();

// Simulation: real HMAC bets with all their rounds and a fresh random server seed every 1,000 nonces. Pass or
// fail is one chi-squared test: the symbol of each of the 18 positions of the regular round against its exact input
// counts. The positions use different floats, so their statistics add up. The returns and the numbers of bonus and
// special games are reported, not tested: most of the return comes from rare rounds.
const started = Date.now();
const KIND = ROWS.flatMap((rows, reel) => Array(rows).fill(reel === 0 || reel === 4 ? "outer" : "inner"));
const seen = KIND.map(() => new Uint32Array(SYMBOLS.length));
let returned = 0;
let fromSpecialInBonus = 0;
let paying = 0;
let bonuses = 0;
let bonusRounds = 0;
let specials = 0;
let specialsInBonus = 0;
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
  let used = 0;
  let total = 0;
  const special = () => {
    const held = new Uint8Array(SPECIAL_POSITIONS);
    for (let i = 0; i < SPECIAL_SPINS; i++) {
      const list = roundFloats(serverSeed, "fg-simulation", nonce, used, true);
      used += SPECIAL_POSITIONS;
      list.forEach((f, k) => {
        if (!held[k] && symbolOf(f, "inner") === "samurai") held[k] = 1;
      });
    }
    return SPECIAL_PAYS[held.reduce((a, b) => a + b, 0)];
  };
  const first = quickRound(roundFloats(serverSeed, "fg-simulation", nonce, used), "regular");
  used += POSITIONS;
  first.codes.forEach((code, position) => (seen[position][code] += 1));
  total += first.multiplier;
  if (first.multiplier > 0) paying += 1;
  let left = first.bonus ? BONUS_SPINS : 0;
  let given = left;
  if (left) bonuses += 1;
  if (first.special) {
    specials += 1;
    total += special();
  }
  while (left > 0) {
    left -= 1;
    bonusRounds += 1;
    const round = quickRound(roundFloats(serverSeed, "fg-simulation", nonce, used), "bonus");
    used += POSITIONS;
    total += round.multiplier;
    if (round.bonus && given < BONUS_SPIN_CAP) {
      left += BONUS_SPINS;
      given += BONUS_SPINS;
    }
    if (round.special) {
      specialsInBonus += 1;
      const paid = special();
      total += paid;
      fromSpecialInBonus += paid;
    }
  }
  returned += total;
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
seen.forEach((counts, position) => {
  const inputs = Object.fromEntries(inputsPerSymbol(KIND[position]));
  SYMBOLS.forEach((symbol, code) => {
    if (!inputs[symbol]) return;
    const expected = (rounds * inputs[symbol]) / 2 ** 32;
    chi2 += (counts[code] - expected) ** 2 / expected;
    observedCounts.push(counts[code]);
    expectedCounts.push(expected);
  });
  df += Object.keys(inputs).length - 1;
});
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
const referenceExactRtp = exact.rtp;
const referenceSigma = Math.sqrt(referencePaidSquared / rounds - (referencePaid / rounds) ** 2);
save(
  `${here}simulation.json`,
  JSON.stringify(
    {
      rounds,
      seconds: (Date.now() - started) / 1000,
      chiSquared: { statistic: chi2, df, z, pass },
      rtp: returned / rounds,
      exactRtp: exact.rtp,
      rtpWithoutSpecialGamesFromBonusRounds: (returned - fromSpecialInBonus) / rounds,
      exactRtpWithoutSpecialGamesFromBonusRounds: exact.rtpWithoutSpecialInBonus,
      payingRegularRounds: paying / rounds,
      bonuses: { seen: bonuses, expected: exact.chanceOfBonus * rounds },
      bonusRoundsPerBonus: { seen: bonusRounds / bonuses, expected: exact.bonusRoundsPerBonus },
      specialGamesFromRegularRounds: { seen: specials, expected: exact.chanceOfSpecial * rounds },
      specialGamesFromBonusRounds: { seen: specialsInBonus, expected: exact.chanceOfBonus * exact.bonusRoundsPerBonus * exact.chanceOfSpecial * rounds },
      highestMultiplier: highest,
      convergence: { setting: "Base spin on 20 lines", exactRtp: referenceExactRtp, sigma: referenceSigma, sigmaSource: "simulation", points: convergence },
      counts: { observed: observedCounts, expected: expectedCounts },
    },
    null,
    2,
  ) + "\n",
);
console.log(`simulation        ${rounds.toLocaleString("en-US")} rounds, chi-squared ${chi2.toFixed(0)} on ${df} degrees of freedom (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);

process.exit(pass ? 0 : 1);
