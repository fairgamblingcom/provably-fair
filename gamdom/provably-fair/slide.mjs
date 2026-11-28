// Gamdom Slide, a Limbo: the player sets a target multiplier and wins it when the result reaches it.
// Specification: gamdom/docs/provably-fair-2026-11-24.md, "Sample Code", section "Slide" (the sandbox "limbo-verifier").
// Reference cases: gamdom/audits/slide/02-rng/reference-cases.json.
import { UNIFORM_MAX, digestHex, uniform40, weightsModulo } from "./core.mjs";

// createLimbo: the value up to 10^12 modulo 2^32 − 1, then 2^32 / (num + 1) × 0.99, rounded to four decimals.
export const MODULUS = 2 ** 32 - 1;
export const RETURN = 0.99;
export const multiplierOf = (num) => Number(((2 ** 32 / (num + 1)) * (1 - 0.01)).toFixed(4));
export function result(serverSeed, clientSeed, nonce) {
  const hex = digestHex(serverSeed, clientSeed, nonce);
  const { value, step } = uniform40(hex);
  const num = value === null ? MODULUS - 1 : value % MODULUS;
  return { hex, step, num, multiplier: multiplierOf(num) };
}

// A bet wins its target when the result reaches it. No bet of the session had a result equal to its target.
export const wins = (multiplier, target) => multiplier >= target;

// The payout goes through Gamdom's internal coins, 1,500 to the US dollar: the stake in coins times the target, cut to
// whole coins, then back to units of 0.000001 and rounded. 0.10 at 1.01× is 150 coins × 1.01 = 151.5, paid as 151
// coins = 0.100667 (bet 4 of the session).
export const COINS_PER_USD = 1500;
export const UNITS_PER_USD = 1_000_000;
export function payoutUnits(betInUnit, target) {
  const betCoins = Math.round((betInUnit * COINS_PER_USD) / UNITS_PER_USD);
  const winCoins = Math.floor(betCoins * target);
  return { betCoins, winCoins, winInUnit: Math.round((winCoins * betInUnit) / betCoins) };
}

// Exact chance of reaching a target. num < (10^12 + 1) mod (2^32 − 1) comes from 233 of the accepted values, every
// other num from 232. The result falls as num grows, so the winning nums are 0 to the last one that still reaches it.
const { total, extraBelow } = weightsModulo(MODULUS);
const E = Number(extraBelow);
const TOTAL = Number(total);
export function lastWinningNum(target) {
  if (multiplierOf(0) < target) return -1;
  let lo = 0;
  let hi = MODULUS - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    if (multiplierOf(mid) >= target) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
export function weightUpTo(n) {
  const k = n + 1;
  return 233 * Math.min(k, E) + 232 * Math.max(0, k - E);
}
export function enumerate(target) {
  const n = lastWinningNum(target);
  const chance = weightUpTo(n) / TOTAL;
  return { target, lastWinningNum: n, chance, rtp: chance * target };
}
export { E as HEAVY_BELOW, TOTAL as ACCEPTED, UNIFORM_MAX };
