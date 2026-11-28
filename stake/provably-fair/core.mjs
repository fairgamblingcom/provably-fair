// Shared primitives of every Stake Original that runs on a seed pair.
// Specification: stake/docs/provably-fair-2026-11-20.md (Implementation and Conversions).
import { createHash, createHmac } from "node:crypto";

// Commitment: Stake shows SHA-256 of the server seed string before play and reveals the seed on rotation.
export const sha256Hex = (text) => createHash("sha256").update(text, "utf8").digest("hex");

// Key and message are UTF-8 strings, exactly as the fairness panel shows them.
export const hmacSha256 = (key, message) => createHmac("sha256", Buffer.from(key, "utf8")).update(message, "utf8").digest();

// One HMAC digest of 32 bytes per round, message "clientSeed:nonce:round". A game that needs more than 32 bytes
// continues with the next round. The cursor is the byte offset at which a game starts reading.
// The card games on Stake's calculation page write nonce 0 as an empty string ("clientSeed::0"). Live bets start at
// nonce 1, so this only matters when a calculation page value at nonce 0 is reproduced.
export function* byteStream(serverSeed, clientSeed, nonce, cursor = 0, emptyNonceAtZero = false) {
  const nonceText = emptyNonceAtZero && nonce === 0 ? "" : String(nonce);
  let round = Math.floor(cursor / 32);
  let i = cursor % 32;
  for (;;) {
    const digest = hmacSha256(serverSeed, `${clientSeed}:${nonceText}:${round}`);
    while (i < 32) yield digest[i++];
    i = 0;
    round += 1;
  }
}

// Four bytes become one number in [0, 1): b0/256 + b1/256^2 + b2/256^3 + b3/256^4. There are 2^32 possible values.
export const bytesToFloat = (b) => b[0] / 256 + b[1] / 256 ** 2 + b[2] / 256 ** 3 + b[3] / 256 ** 4;

export function floats(serverSeed, clientSeed, nonce, count, cursor = 0, emptyNonceAtZero = false) {
  const bytes = byteStream(serverSeed, clientSeed, nonce, cursor, emptyNonceAtZero);
  const out = [];
  for (let k = 0; k < count; k++) out.push(bytesToFloat([bytes.next().value, bytes.next().value, bytes.next().value, bytes.next().value]));
  return out;
}

// How many of the 2^32 possible floats give each index when a float is multiplied by `size` and rounded down. 2^32 only
// divides evenly by powers of two up to 2^32, so for every other size some indexes get one float more than others.
export function inputsPerIndex(size) {
  const n = BigInt(size);
  const counts = [];
  let previous = 0n;
  for (let i = 1n; i <= n; i++) {
    const edge = (i * 2n ** 32n + n - 1n) / n;
    counts.push(edge - previous);
    previous = edge;
  }
  return counts;
}

// Draws without repeats, one float per draw: index = floor(float × items left), then the item leaves the pool.
// Used by Keno, Mines, Pump, Chicken, Video Poker and Dragon Tower.
export function drawWithoutReplacement(pool, floatList) {
  const items = [...pool];
  return floatList.map((f) => items.splice(Math.floor(f * items.length), 1)[0]);
}

// Stake's card order: by rank from 2 to A, and within a rank ♦ ♥ ♠ ♣. Index = floor(float × 52).
const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
const SUITS = ["♦", "♥", "♠", "♣"];
export const CARDS = RANKS.flatMap((rank) => SUITS.map((suit) => `${suit}${rank}`));
