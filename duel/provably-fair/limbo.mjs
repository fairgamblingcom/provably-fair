// Duel Limbo.
// Specification: duel/docs/provably-fair-2026-11-24.md, "Calculation Code of the Verifier", section "Limbo".
// Reference cases: duel/audits/limbo/02-rng/reference-cases.json.
import { hmacHex } from "./core.mjs";

// roll = 2^32 / (value + 1), cut to six decimals, at least 1. The game takes the edge of the bet out of it, cut to six
// decimals again, and shows that result cut to two decimals. A bet wins its target when the result reaches it.
export const MAX = 2 ** 32;
export const EDGE = 0.001; // the edge Duel's data lists for Limbo under Zero Edge, paid back as rakeback
export const rollOf = (value) => Math.max(1, Math.floor((MAX / (value + 1)) * 1e6) / 1e6);
export const afterEdge = (roll, edge = EDGE) => Math.max(1, Math.floor(roll * (1 - edge) * 1e6) / 1e6);
export function result(serverSeed, clientSeed, nonce, edge = EDGE) {
  const hex = hmacHex(serverSeed, `${clientSeed}:${nonce}`);
  const value = parseInt(hex.slice(0, 8), 16);
  const roll = rollOf(value);
  const after = afterEdge(roll, edge);
  return { hex, value, roll, after, shown: (Math.floor(after * 100) / 100).toFixed(2) };
}
export const wins = (after, target) => after >= target;

// Exact chance of reaching a target: the result falls as the value grows, so the winning values are 0 to the last one
// whose result still reaches it, out of 2^32.
export function lastWinningValue(target, edge = EDGE) {
  if (afterEdge(rollOf(0), edge) < target) return -1;
  let lo = 0;
  let hi = MAX - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    if (afterEdge(rollOf(mid), edge) >= target) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
export function enumerate(target, edge = EDGE) {
  const v = lastWinningValue(target, edge);
  const chance = (v + 1) / MAX;
  return { target, lastWinningValue: v, chance, rtp: chance * target };
}
