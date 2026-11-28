// Gamdom Crash.
// Specification: gamdom/docs/provably-fair-2026-11-24.md, "How it works" and "Sample Code", section "Crash".
// Reference cases: gamdom/audits/crash/02-rng/reference-cases.json.
import { createHash, createHmac } from "node:crypto";

export const SALT = "00000000000000000000edc5e1ed1ff95db154803c98356e3856e8eb8c74fd2d";
// The hash of a round is the SHA-256 of the hash of the round after it, as text.
export const previousHash = (hash) => createHash("sha256").update(hash, "utf8").digest("hex");
export function stepsBack(later, earlier, limit = 20_000_000) {
  let h = later;
  for (let i = 0; i <= limit; i++, h = previousHash(h)) if (h === earlier) return i;
  return null;
}

// divisible: the digest as a number modulo 100, read in chunks of 4 hex characters as the sample code does.
function divisible(hex, mod) {
  let val = 0;
  const o = hex.length % 4;
  for (let i = o > 0 ? o - 4 : 0; i < hex.length; i += 4) val = ((val << 16) + parseInt(hex.substring(i, i + 4), 16)) % mod;
  return val === 0;
}

// crashPointFromHash: HMAC-SHA256 with the round hash as the key and the salt as the message. A digest divisible by
// 100 crashes at 1.00. Otherwise the first 52 bits h give floor(2^52 / (2^52 − h) × 100) / 100.
export function result(hash) {
  const digest = createHmac("sha256", Buffer.from(hash, "utf8")).update(SALT, "utf8").digest("hex");
  if (divisible(digest, 100)) return { digest, instant: true, multiplier: 1 };
  const h = parseInt(digest.slice(0, 13), 16);
  const e = 2 ** 52;
  return { digest, instant: false, h, multiplier: Math.floor((e / (e - h)) * 100) / 100 };
}

// Exact chance that a round reaches x: the round is not an instant crash (99 of 100 digests) and
// floor(2^52 / (2^52 − h) × 100) / 100 ≥ x, which holds for h ≥ 2^52 × (1 − 1/x) up to the rounding of the floor.
export function chanceToReach(x) {
  const e = 2 ** 52;
  const hMin = Math.ceil(e * (1 - 1 / x));
  return 0.99 * ((e - hMin) / e);
}
