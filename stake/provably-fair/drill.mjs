// Stake Drill.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Drill".
// Reference cases: stake/audits/drill/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

// Three drills run in every round. The player picks one of them and a target multiplier.
export const DRILLS = 3;
// A float below 0.02 stops the drill at once at 1.00×. Otherwise the multiplier is 0.98 / (1 − float), at most 2,000,000.
export const RETURN = 0.98;
export const INSTANT = 0.02;
export const MAX_MULTIPLIER = 2_000_000;
// The lowest and the highest target the game accepts.
export const MIN_TARGET = 1.01;
export const MAX_TARGET = 2_000_000;

export const multiplierOf = (float) => (float < INSTANT ? 1 : Math.min(RETURN / (1 - float), MAX_MULTIPLIER));
// The game and Stake's calculation page show the multiplier cut to two decimals: 1.8360 is shown as 1.83×.
export const shown = (multiplier) => Math.floor(multiplier * 100) / 100;

// One float per drill, in the order the game shows the drills from left to right. Twelve bytes, all from round 0.
export function result(serverSeed, clientSeed, nonce) {
  const draws = floats(serverSeed, clientSeed, nonce, DRILLS);
  const multipliers = draws.map(multiplierOf);
  return { floats: draws, multipliers, shown: multipliers.map(shown) };
}

// Settings are { target, drill }, drill 1 to 3. The bet wins when the picked drill reaches the target, and it then
// pays the bet amount times the target, whatever the drill reached beyond it.
export const wins = (multipliers, { target, drill }) => multipliers[drill - 1] >= target;

// Stake states the win chance as 98 divided by the target, in percent.
export const statedChance = (target) => (RETURN * 100) / target;

const INPUTS = 2n ** 32n;
const toNumber = (numerator, denominator) => Number((numerator * 10n ** 30n) / denominator) / 1e30;

// How many of the 2^32 floats give a multiplier of at least `target` (two decimals at most). With float = k / 2^32
// and j = 2^32 − k, the multiplier 0.98 × 2^32 / j is at least the target for every j up to 0.98 × 2^32 / target.
// Counted in whole numbers: 98 × 2^32 divided by the target in hundredths, rounded down.
export function inputsAtLeast(target) {
  const hundredths = BigInt(Math.round(target * 100));
  return hundredths <= 100n ? INPUTS : (98n * INPUTS) / hundredths;
}

// Exact win chance and RTP of one target, counted over all 2^32 floats. It is the same for each of the three drills.
export function enumerate({ target }) {
  const winningInputs = inputsAtLeast(target);
  const chance = toNumber(winningInputs, INPUTS);
  return { target, winningInputs: Number(winningInputs), chance, statedChance: statedChance(target) / 100, rtp: toNumber(winningInputs * BigInt(Math.round(target * 100)), INPUTS * 100n) };
}
