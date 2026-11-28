// Rainbet Rock Paper Scissors.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "Rock Paper Scissors", "Current Logic" (since Jun 12, 2026, 12:00 UTC).
import { uint32Stream, unbiasedInt } from "./core.mjs";

export const HANDS = ["R", "P", "S"];

// House hand of one round: a fresh HMAC-SHA256 stream per round with message "clientSeed:nonce:round:rock-paper-scissors"
// (round is part of the message), first unbiased int in [0, 3): 0 = R, 1 = P, 2 = S.
export function houseHand(serverSeed, clientSeed, nonce, round) {
  const stream = uint32Stream(serverSeed, `${clientSeed}:${nonce}:${round}:rock-paper-scissors`, "sha256");
  return HANDS[unbiasedInt(stream, HANDS.length)];
}
