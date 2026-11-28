// Shuffle Limbo.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Game Events", section "Limbo".
// Reference cases: shuffle/audits/limbo/02-rng/reference-cases.json.
import { bytesToFloat, hmacSha256 } from "./core.mjs";

export const MAX_VALUE = 2 ** 24;
export const RETURN = 0.99;
// The game takes targets from 1.01 to 1,000,000: it shows "Minimum is 1.01" or "Maximum is 1000000" and locks the Bet
// button outside of them (shuffle/audits/limbo/03-game-logic/03a-limit-test-1.png to 03a-limit-test-4.png).
export const MIN_TARGET = 1.01;
export const MAX_TARGET = 1_000_000;

// Cuts a number off after two decimals, as toFixed(2, ROUND_DOWN) does in the documentation's code. Every value of
// the formula lies between 0.98 and 16,609,443.84, so its shortest decimal form has no exponent.
export function roundDown2(value) {
  const [whole, decimals = ""] = String(value).split(".");
  return Number(`${whole}.${decimals.slice(0, 2).padEnd(2, "0")}`);
}

// One float from the first four bytes of round 0. raw = 0.99 × 2^24 / (2^24 × float + 1), cut off after two decimals.
export function result(serverSeed, clientSeed, nonce) {
  const message = `${clientSeed}:${nonce}:0`;
  const digest = hmacSha256(serverSeed, message);
  const bytes = [...digest.subarray(0, 4)];
  const float = bytesToFloat(bytes);
  const raw = (RETURN * MAX_VALUE) / (MAX_VALUE * float + 1);
  return { message, digestHex: digest.toString("hex"), bytes, float, raw, multiplier: roundDown2(raw) };
}

// Settings are { target }. The bet wins when the result is at least the target and pays the stake times the target.
export const wins = (multiplier, { target }) => multiplier >= target;
// The game states the chance as 99 divided by the target, in percent with eight decimals.
export const statedChance = ({ target }) => (RETURN * 100) / target;

// Exact chance and RTP of one target, counted over all 2^32 floats k / 2^32. The result is at least the target t
// when 0.99 × 2^24 / (k / 256 + 1) >= t, which is k <= 99 × 2^32 / (100 × t) − 256. With the target in hundredths T
// that is floor(99 × 2^32 / T) − 255 values of k, counting k = 0.
const INPUTS = 2 ** 32;
export function winningInputs({ target }) {
  const hundredths = Math.round(target * 100);
  return Math.min(INPUTS, Math.max(0, Math.floor((99 * INPUTS) / hundredths) - 255));
}
export function enumerate(settings) {
  const inputs = winningInputs(settings);
  const chance = inputs / INPUTS;
  return { ...settings, winningInputs: inputs, chance, statedChance: statedChance(settings) / 100, rtp: chance * settings.target };
}

// The float k / 2^32 as the formula sees it, for checks of single inputs.
export const rawOf = (k) => (RETURN * MAX_VALUE) / (MAX_VALUE * (k / INPUTS) + 1);

// Since 2026-11-26 at the latest the game computes the result from the first four bytes as one 32-bit number k:
// raw = 0.99 × 2^32 / (k + 1), cut off after two decimals, shown no lower than 1.00 and no higher than 1,000,000.
// The documentation still shows the formula above. Evidence: shuffle/audits/limbo/02-rng/recheck-2026-11-26.json.
export function resultSince20261126(serverSeed, clientSeed, nonce) {
  const digest = hmacSha256(serverSeed, `${clientSeed}:${nonce}:0`);
  const k = digest.readUInt32BE(0);
  const raw = (RETURN * INPUTS) / (k + 1);
  return { digestHex: digest.toString("hex"), k, raw, multiplier: Math.min(MAX_TARGET, Math.max(1, roundDown2(raw))) };
}
// The exact value of raw for a 32-bit k, as a decimal string with 20 decimals, cut off.
export function rawSince20261126Exact(k) {
  const q = (99n * 2n ** 32n * 10n ** 20n) / (100n * (BigInt(k) + 1n));
  const s = q.toString().padStart(21, "0");
  return `${s.slice(0, -20)}.${s.slice(-20)}`;
}
// A target t wins when raw >= t, which holds for floor(99 × 2^32 / T) values of k, with T the target in hundredths.
export function enumerateSince20261126({ target }) {
  const hundredths = Math.round(target * 100);
  const inputs = Math.min(INPUTS, Math.floor((99 * INPUTS) / hundredths));
  return { target, winningInputs: inputs, chance: inputs / INPUTS, rtp: (inputs / INPUTS) * target };
}
