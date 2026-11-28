// Gamdom Roulette.
// Specification: gamdom/docs/provably-fair-2026-11-24.md, "How it works" and "Sample Code", section "Roulette".
// Reference cases: gamdom/audits/roulette/02-rng/reference-cases.json.
import { createHash } from "node:crypto";

export const SALT = "00000000000000000000edc5e1ed1ff95db154803c98356e3856e8eb8c74fd2d";
export const previousHash = (hash) => createHash("sha256").update(hash, "utf8").digest("hex");

// saltHash: SHA-256 of the JSON text ["<round hash>","<salt>"]. gameResultFromSeed: its first 13 hex characters
// (52 bits) modulo 101. 0 is green, 1 to 50 red, 51 to 100 black.
export const SLOTS = 101;
export function result(hash) {
  const seed = createHash("sha256").update(JSON.stringify([hash, SALT]), "utf8").digest("hex");
  const number = Number(BigInt("0x" + seed.slice(0, 13)) % BigInt(SLOTS));
  return { seed, number, color: number === 0 ? "green" : number <= 50 ? "red" : "black" };
}
// The payouts the game shows: red and black 2×, green 100× (gamdom/audits/roulette/03-game-logic).
export const PAYOUT = { red: 2, black: 2, green: 100 };

// Exact chances: 2^52 values modulo 101. 2^52 mod 101 of the numbers get one value more than the others.
export function enumerate() {
  const total = 2n ** 52n;
  const base = total / 101n;
  const extra = total % 101n;
  const weight = (n) => Number(base + (BigInt(n) < extra ? 1n : 0n)) / Number(total);
  const p = { green: weight(0), red: 0, black: 0 };
  for (let n = 1; n <= 50; n++) p.red += weight(n);
  for (let n = 51; n <= 100; n++) p.black += weight(n);
  return { extraBelow: Number(extra), chances: p, rtp: Object.fromEntries(Object.keys(p).map((c) => [c, p[c] * PAYOUT[c]])) };
}
