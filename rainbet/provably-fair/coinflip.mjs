// Rainbet Coinflip.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "Coinflip", "Current Logic".
// Reference cases: rainbet/audits/coinflip/02-rng/reference-cases.json.
import { gameStream } from "./core.mjs";

// One coin per bit of the 32-bit numbers of the stream, from the most significant bit on: 0 is tails, 1 is heads.
export function result(serverSeed, clientSeed, nonce, coins) {
  const stream = gameStream(serverSeed, clientSeed, nonce, "coinflip");
  const sides = [];
  let buffer = 0, left = 0;
  while (sides.length < coins) {
    if (left === 0) { buffer = stream.next().value; left = 32; }
    sides.push((buffer >>> (left - 1)) & 1 ? "heads" : "tails");
    left -= 1;
  }
  return sides;
}
