// Stake Crash.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Crash", which refers to a seeding thread on BitcoinTalk.
// The formula here reproduces the rounds on file: stake/audits/crash/02-rng/reference-cases.json.
import { createHash, createHmac } from "node:crypto";

// The salt of every round: the hash of Bitcoin block 584,500, as the bet record shows it under "Seed".
export const SEED = "0000000000000000001b34dc6a1e86083f95500b096231436e9b25cbdd0075c4";
export const RETURN = 0.99;

// The hash of the round before: SHA-256 of the hash of this round, both as hex text.
export const previousHash = (hash) => createHash("sha256").update(hash, "utf8").digest("hex");

// digest = HMAC-SHA256(key = round hash as text, message = salt). n = the first eight hex characters as an integer.
// multiplier = floor(2^32 / (n + 1) × 0.99 × 100) / 100, and at least 1.
export function result(hash, { seed = SEED, share = RETURN } = {}) {
  const digest = createHmac("sha256", hash).update(seed, "utf8").digest("hex");
  const n = parseInt(digest.slice(0, 8), 16);
  return { digest, n, multiplier: multiplierOf(n, share) };
}

// The multiplier of the number n, in the same double precision steps as above.
export const multiplierOf = (n, share = RETURN) => Math.max(1, Math.floor((2 ** 32 / (n + 1)) * share * 100) / 100);

// Exact chance of reaching a cash-out target t of two decimals, 1.01 or more. With T = 100 t, the round reaches t when
// 2^32 / (n + 1) × share × 100 >= T, which holds for n + 1 <= share × 100 × 2^32 / T: floor(share × 100 × 2^32 / T)
// of the 2^32 values of n. The product stays below 2^53, so the division and the floor are exact in double precision.
export const INPUTS = 2 ** 32;
export function enumerate(target, share = RETURN) {
  const hundredths = Math.round(target * 100);
  const winningInputs = Math.min(INPUTS, Math.floor((Math.round(share * 100) * INPUTS) / hundredths));
  const chance = winningInputs / INPUTS;
  return { target, winningInputs, chance, rtp: chance * target };
}
// The double precision formula must agree with the exact count at the edge: the last winning n reaches the target,
// the next one does not.
export function edgeHolds(target, share = RETURN) {
  const { winningInputs } = enumerate(target, share);
  const t = Math.round(target * 100) / 100;
  const lastWins = winningInputs === 0 || multiplierOf(winningInputs - 1, share) >= t;
  const nextLoses = winningInputs === INPUTS || multiplierOf(winningInputs, share) < t;
  return lastWins && nextLoses;
}

// How many rounds lie between two hashes of the chain, counted back from the later one, up to a limit.
export function stepsBack(later, earlier, limit = 10_000_000) {
  let hash = later;
  for (let i = 0; i <= limit; i++) {
    if (hash === earlier) return i;
    hash = previousHash(hash);
  }
  return null;
}
