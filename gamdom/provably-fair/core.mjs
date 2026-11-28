// Shared primitives of every Gamdom Original that runs on a seed pair.
// Specification: gamdom/docs/provably-fair-2026-11-24.md, the sample code of each game.
import { createHash, createHmac } from "node:crypto";

// Commitment: Gamdom shows SHA-256 of the server seed before play and reveals the seed in the bet records after the
// rotation.
export const sha256Hex = (text) => createHash("sha256").update(text, "utf8").digest("hex");

// HMAC-SHA512 with the server seed as the key and "clientSeed-nonce" as the message, as hex: 128 characters per bet.
export const digestHex = (serverSeed, clientSeed, nonce) => createHmac("sha512", Buffer.from(serverSeed, "utf8")).update(`${clientSeed}-${nonce}`, "utf8").digest("hex");

// generateUniformNumber of the sample code of Dice, Plinko and Slide: the hex is read in steps of 10 characters
// (40 bits), and the first value up to 1,000,000,000,000 is taken. The code checks the end of the hex after every
// step and gives up after the eleventh value even when the twelfth would fit; it then returns its fallback. The chance
// that eleven values in a row lie above 10^12 is about 3 in 10^12.
export const UNIFORM_MAX = 1_000_000_000_000;
export function uniform40(hex) {
  for (let index = 0; ; ) {
    const value = parseInt(hex.slice(index * 10, index * 10 + 10), 16);
    index += 1;
    if (index * 10 + 10 > hex.length) return { value: null, step: index };
    if (value <= UNIFORM_MAX) return { value, step: index };
  }
}

// The value up to 10^12 is reduced modulo m. 10^12 + 1 values do not split evenly over m results unless m divides
// 10^12 + 1: the results below (10^12 + 1) mod m get one value more than the others.
export function weightsModulo(m) {
  const total = BigInt(UNIFORM_MAX) + 1n;
  const big = total / BigInt(m) + 1n;
  return { total, extraBelow: total % BigInt(m), heavy: big, light: big - 1n };
}

// Mines, Keno, Pocket Dice and Blackjack: 4 hex characters (16 bits) per draw, float = value / 65536.
export const floats16 = (hex, count, from = 0) => Array.from({ length: count }, (_, i) => parseInt(hex.slice(from + 4 * i, from + 4 * (i + 1)), 16) / 65536);
