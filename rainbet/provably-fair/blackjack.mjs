// Rainbet Blackjack.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "Blackjack", "Current Logic" (since Jun 9, 2026, 15:00 UTC).
import { gameStream, unbiasedInt } from "./core.mjs";

export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K"];
export const SUITS = ["c", "d", "h", "s"];
export const DECKS = 8;
export const DRAWN = 16;

// Shoe of 8 decks (416 cards, suit-major: all ranks of c, then d, h, s, repeated 8 times). The stream is HMAC-SHA512 with
// message "clientSeed:nonce:blackjack", ONE stream for the whole round. Lazy Fisher-Yates from the end: for k = 0.. take
// remaining = 416 - k, j = unbiased int in [0, remaining), swap positions j and remaining-1, the card now at remaining-1 is drawn.
// Returns the first `count` cards of the shoe as "<rank><suit>" strings, in drawing order.
export function shoe(serverSeed, clientSeed, nonce, count = DRAWN) {
  const records = [];
  for (let d = 0; d < DECKS; d++) for (const s of SUITS) for (const r of RANKS) records.push(r + s);
  const stream = gameStream(serverSeed, clientSeed, nonce, "blackjack", "sha512");
  const out = [];
  for (let k = 0; k < count; k++) {
    const remaining = records.length - k;
    const j = unbiasedInt(stream, remaining);
    [records[remaining - 1], records[j]] = [records[j], records[remaining - 1]];
    out.push(records[remaining - 1]);
  }
  return out;
}
