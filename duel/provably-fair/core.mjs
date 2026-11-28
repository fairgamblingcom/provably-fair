// Shared primitives of every Duel Original that runs on a seed pair.
// Specification: duel/docs/provably-fair-2026-11-24.md, the calculation code of each game in Duel's verifier.
import { createHash, createHmac } from "node:crypto";

// Duel shows the SHA-256 of the server seed before play. The seed is a hex string; the hash is of that string.
export const sha256Hex = (text) => createHash("sha256").update(text, "utf8").digest("hex");
export const sha256OfBytes = (hex) => createHash("sha256").update(Buffer.from(hex, "hex")).digest("hex");

// generateHMAC_SHA256(keyHex, message): the key is the server seed read as hex bytes, the message a UTF-8 string.
export const hmacHex = (serverSeed, message) => createHmac("sha256", Buffer.from(serverSeed, "hex")).update(message, "utf8").digest("hex");

// Rejection sampling as in the code of Dice, Mines and Keno: the digest is read in steps of 8 hex characters; the first
// value below the largest multiple of `range` that fits in 2^32 − 1 is taken modulo `range`. Returns null when all
// eight values of the digest are rejected.
export const MAX_UINT32 = 0xffffffff;
export function fairIndex(hex, range) {
  const maxFair = MAX_UINT32 - (MAX_UINT32 % range);
  for (let off = 0; off + 8 <= hex.length; off += 8) {
    const value = parseInt(hex.slice(off, off + 8), 16);
    if (value < maxFair) return { index: value % range, value, offset: off };
  }
  return null;
}
