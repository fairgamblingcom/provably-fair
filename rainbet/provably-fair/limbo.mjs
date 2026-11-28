// Rainbet Limbo.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "Limbo", "Current Logic" (since 2026-04-20).
// Reference cases: rainbet/audits/limbo/02-rng/reference-cases.json.
import { UINT32, gameStream } from "./core.mjs";

// The first 32-bit number v of the stream: result = 2^32 / (v + 1) × 0.99, cut off after two decimals, at least 1.
// Computed exactly with whole numbers, as the verifier code does with decimal.js.
export function result(serverSeed, clientSeed, nonce) {
  const v = gameStream(serverSeed, clientSeed, nonce, "limbo").next().value;
  const hundredths = (99n * BigInt(UINT32)) / BigInt(v + 1);
  const shown = Math.max(Number(hundredths) / 100, 1);
  return { v, shown };
}

// The bet wins when the shown result is at least the target and pays the target.
export const wins = (shown, { target }) => shown >= target;
// A target t (in hundredths T) wins for v + 1 <= 99 × 2^32 / T, that is floor(99 × 2^32 / T) values of v.
export function enumerate({ target }) {
  const T = BigInt(Math.round(target * 100));
  const winningInputs = Number((99n * BigInt(UINT32)) / T);
  return { target, winningInputs, chance: winningInputs / UINT32, rtp: (winningInputs / UINT32) * target };
}
