// Stake Limbo.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Limbo", and Stake's calculation page, which writes the step
// "Raw to Edged" as 4294967296 / (k + 1) * (1 - 0.01). Reference cases: stake/audits/limbo/02-rng/reference-cases.json.
import { hmacSha256 } from "./core.mjs";

export const INPUTS = 2 ** 32;
export const EDGE = 0.01;
export const MIN_TARGET = 1.01;
export const MAX_TARGET = 1_000_000;

// The first four bytes of round 0 as one number k from 0 to 2^32 − 1, the same as float × 2^32.
export function inputOf(serverSeed, clientSeed, nonce) {
  return hmacSha256(serverSeed, `${clientSeed}:${nonce}:0`).readUInt32BE(0);
}
// In the order of the calculation page: 2^32 divided by k + 1, then times 1 − 0.01.
export const rawOf = (k) => (INPUTS / (k + 1)) * (1 - EDGE);
// Cut off after two decimals, results below 1 shown as 1.
export const shownOf = (raw) => Math.max(Math.floor(raw * 100) / 100, 1);

export function result(serverSeed, clientSeed, nonce) {
  const k = inputOf(serverSeed, clientSeed, nonce);
  const raw = rawOf(k);
  return { k, raw, shown: shownOf(raw) };
}

// The bet wins when the result is at least the target and pays the stake times the target.
export const wins = (raw, { target }) => raw >= target;
// The game states the chance as 99 divided by the target, in percent.
export const statedChance = ({ target }) => 99 / target;

// The documentation's formula: 1e8 / (float × 1e8) × 0.99, which is 0.99 / float.
export const documentedRawOf = (k) => (1e8 / ((k / INPUTS) * 1e8)) * (1 - EDGE);

// Exact chance and RTP of one target over all 2^32 inputs. raw >= t holds for k + 1 <= 0.99 × 2^32 / t, which with
// the target in hundredths T is floor(99 × 2^32 / T) values of k.
export function enumerate({ target }) {
  const hundredths = BigInt(Math.round(target * 100));
  const winningInputs = Number((99n * 2n ** 32n) / hundredths);
  const chance = winningInputs / INPUTS;
  return { target, winningInputs, chance, statedChance: statedChance({ target }) / 100, rtp: chance * target };
}
