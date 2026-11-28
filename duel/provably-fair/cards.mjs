// The card draw shared by Duel's card games (Hilo, Blackjack): an infinite deck, one HMAC per card.
// Specification: duel/docs/provably-fair-2026-11-24.md, "Calculation Code of the Verifier", sections "Hilo" and "Blackjack".
import { hmacHex } from "./core.mjs";

const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
const SUITS = ["D", "H", "S", "C"];
export const CARDS = RANKS.flatMap((r) => SUITS.map((s) => r + s));
const LIMIT = 52 * Math.floor(0x100000000 / 52);

// The card at a cursor: HMAC of clientSeed:nonce:cursor, the first 32-bit value below 52 × ⌊2³² / 52⌋, modulo 52.
export function card(serverSeed, clientSeed, nonce, cursor) {
  const hex = hmacHex(serverSeed, `${clientSeed}:${nonce}:${cursor}`);
  for (let off = 0; off + 8 <= hex.length; off += 8) {
    const value = parseInt(hex.slice(off, off + 8), 16);
    if (value < LIMIT) return CARDS[value % 52];
  }
  return null;
}
export const cards = (serverSeed, clientSeed, nonce, count) => Array.from({ length: count }, (_, c) => card(serverSeed, clientSeed, nonce, c));
export const rankOf = (c) => c.replace(/[DHSC]$/, "");
