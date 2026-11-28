// Shared primitives of every Shuffle Original that runs on a seed pair.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Implementation" (byteGenerator and generateFloats).
import { createHash, createHmac } from "node:crypto";

// Commitment: Shuffle shows SHA-256 of the server seed string before play and reveals the seed after the rotation.
export const sha256Hex = (text) => createHash("sha256").update(text, "utf8").digest("hex");

// Key and message are UTF-8 strings, exactly as the Provably Fair panel shows them.
export const hmacSha256 = (key, message) => createHmac("sha256", Buffer.from(key, "utf8")).update(message, "utf8").digest();

// byteGenerator: one HMAC digest of 32 bytes per round, message "clientSeed:nonce:round". A game that needs more
// than 32 bytes continues with the next round. The cursor is the byte offset at which a game starts reading.
export function* byteStream(serverSeed, clientSeed, nonce, cursor = 0) {
  let round = Math.floor(cursor / 32);
  let i = cursor % 32;
  for (;;) {
    const digest = hmacSha256(serverSeed, `${clientSeed}:${nonce}:${round}`);
    while (i < 32) yield digest[i++];
    i = 0;
    round += 1;
  }
}

// generateFloats: four bytes become one number in [0, 1): b0/256 + b1/256^2 + b2/256^3 + b3/256^4. There are 2^32
// possible values.
export const bytesToFloat = (b) => b[0] / 256 + b[1] / 256 ** 2 + b[2] / 256 ** 3 + b[3] / 256 ** 4;

export function floats(serverSeed, clientSeed, nonce, count, cursor = 0) {
  const bytes = byteStream(serverSeed, clientSeed, nonce, cursor);
  const out = [];
  for (let k = 0; k < count; k++) out.push(bytesToFloat([bytes.next().value, bytes.next().value, bytes.next().value, bytes.next().value]));
  return out;
}

// How many of the 2^32 possible floats give each index when a float is multiplied by `size` and rounded down. 2^32 only
// divides evenly by powers of two, so for every other size some indexes get one float more than others.
export function inputsPerIndex(size) {
  const n = BigInt(size);
  const total = 2n ** 32n;
  const counts = [];
  let previous = 0n;
  for (let index = 1n; index <= n; index++) {
    const edge = (index * total + n - 1n) / n;
    counts.push(edge - previous);
    previous = edge;
  }
  return counts;
}
