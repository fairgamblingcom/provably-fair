// Rainbet War.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "War", "Current Logic".
import { gameStream, unbiasedInt } from "./core.mjs";

export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K"];
export const SUITS = ["c", "d", "h", "s"];
export const DECKS = 8;
export const DRAWN = 26;

// The stream is HMAC-SHA512. The shoe is 8 decks, each suit-major (all ranks of c, then d, h, s). The result is the first 26 cards of a
// lazy partial Fisher-Yates: draw k takes an unbiased index j in [0, n-k), swaps it with position n-k-1 and returns that position.
// The code only returns the 26 cards in draw order; how they are dealt to player and dealer is not in the code.
export function result(serverSeed, clientSeed, nonce) {
  const records = Array.from({ length: DECKS }, () => SUITS.flatMap((s) => RANKS.map((r) => r + s))).flat();
  const stream = gameStream(serverSeed, clientSeed, nonce, "war", "sha512");
  const cards = [];
  for (let k = 0; k < DRAWN; k++) {
    const remaining = records.length - k;
    const j = unbiasedInt(stream, remaining);
    const t = remaining - 1;
    [records[t], records[j]] = [records[j], records[t]];
    cards.push(records[t]);
  }
  return cards;
}
