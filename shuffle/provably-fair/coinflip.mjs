// Shuffle Coinflip.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Game Events", section "Coinflip".
// Reference cases: shuffle/audits/coinflip/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

export const SIDES = ["HEADS", "TAILS"];
export const MAX_COINS = 20;

// One float per flip, read from the start of the byte stream: floor(float × 2), 0 is heads and 1 is tails. A flip
// only depends on its place in the round, so the n-th flip is the same however many flips are generated.
export function result(serverSeed, clientSeed, nonce, { flips }) {
  const draws = floats(serverSeed, clientSeed, nonce, flips);
  const values = draws.map((f) => Math.floor(f * 2));
  return { floats: draws, values, flips: values.map((v) => SIDES[v]) };
}

const choose = (n, k) => {
  let value = 1n;
  for (let i = 0n; i < BigInt(k); i++) value = (value * (BigInt(n) - i)) / (i + 1n);
  return value;
};

// Target mode: `coins` flips, the bet wins when at least `min` of them show the side the player bet on. A float is
// below 0.5 for exactly half of its 2^32 values, so every sequence of flips has the chance 1 / 2^coins.
export function targetWays({ coins, min }) {
  let ways = 0n;
  for (let k = min; k <= coins; k++) ways += choose(coins, k);
  return ways;
}
// Every mode returns 98 %. Classic pays 1.96 for one correct call. With Continuous switched on, every further correct
// call doubles the multiplier: 0.98 × 2^n after n calls, up to 20.
export const RETURN = 0.98;
export const classicMultiplier = (calls = 1) => (98 * 2 ** calls) / 100;

// Target mode pays 0.98 divided by the chance, as an exact fraction [numerator, denominator]. The game states it
// rounded to four decimals and pays on the full value (bet 9 of the session: stated 1.3097, paid 1.309674265191314).
export function targetFraction(settings) {
  return [98n * 2n ** BigInt(settings.coins), 100n * targetWays(settings)];
}
export function targetMultiplier(settings) {
  const [numerator, denominator] = targetFraction(settings);
  return Number(numerator) / Number(denominator);
}
export function targetMultiplierStated(settings) {
  const [numerator, denominator] = targetFraction(settings);
  const scaled = (numerator * 10n ** 5n) / denominator;
  return (Number((scaled + 5n) / 10n) / 10000).toFixed(4);
}
export const targetWins = (flips, { min, side }) => flips.filter((flip) => flip === side).length >= min;
export function enumerateTarget(settings) {
  const ways = targetWays(settings);
  const chance = Number(ways) / 2 ** settings.coins;
  return { ...settings, ways: Number(ways), chance, multiplier: targetMultiplier(settings), multiplierStated: targetMultiplierStated(settings), rtp: RETURN };
}
