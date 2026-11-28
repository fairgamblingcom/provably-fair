// Rainbet Roulette.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "Roulette", "Current Logic".
import { gameStream, unbiasedInt } from "./core.mjs";

// HMAC-SHA256 stream, message "clientSeed:nonce:roulette". One unbiased integer from 0 to 36 (single-zero wheel).
export function roulette(serverSeed, clientSeed, nonce) {
  return unbiasedInt(gameStream(serverSeed, clientSeed, nonce, "roulette"), 37);
}
