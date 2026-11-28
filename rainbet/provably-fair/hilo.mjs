// Rainbet Hilo.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "Hilo", "Current Logic".
import { uint32Stream, unbiasedInt } from "./core.mjs";

export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K"];
export const SUITS = ["c", "d", "h", "s"];

// HMAC-SHA256 stream, message "clientSeed:nonce:round:hilo". One unbiased draw over the 52 cards, deck order is suit
// by suit (c, d, h, s), each suit A to K. Every round has its own stream; the card is drawn with replacement.
export function hiloCardIndex(serverSeed, clientSeed, nonce, round) {
  return unbiasedInt(uint32Stream(serverSeed, `${clientSeed}:${nonce}:${round}:hilo`), 52);
}

export function hiloCard(serverSeed, clientSeed, nonce, round) {
  const index = hiloCardIndex(serverSeed, clientSeed, nonce, round);
  return [RANKS[index % 13], SUITS[Math.floor(index / 13)]];
}
