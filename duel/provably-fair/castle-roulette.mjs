// Duel Castle Roulette.
// Specification: duel/docs/provably-fair-2026-11-24.md, "Calculation Code of the Verifier", section "Castle Roulette".
// The sectors of the wheel are not in the verifier; they are in the game's client code (module "wheel").
import { createHmac } from "node:crypto";
import { drandText } from "./crash.mjs";

export const RANGE = 48;
// Every round has its own server seed and the randomness of one drand round, as in Crash. The result is the first
// 32 bits of the HMAC modulo 48, without rejection sampling.
export function roll(serverSeed, drandHex) {
  const digest = createHmac("sha256", Buffer.from(serverSeed, "hex")).update(`${drandText(drandHex)}:0`, "utf8").digest("hex");
  return parseInt(digest.slice(0, 8), 16) % RANGE;
}
// The result picks a sector by ranges of results: 0 is the 48x sector, 1 and 2 are 24x, 3 to 5 are 16x, 6 to 11 are 8x,
// 12 to 23 are 4x, 24 to 47 are 2x.
export const SECTORS = [
  { multiplier: 48, from: 0, to: 0 },
  { multiplier: 24, from: 1, to: 2 },
  { multiplier: 16, from: 3, to: 5 },
  { multiplier: 8, from: 6, to: 11 },
  { multiplier: 4, from: 12, to: 23 },
  { multiplier: 2, from: 24, to: 47 },
];
export const multiplierOf = (r) => SECTORS.find((s) => s.from <= r && r <= s.to).multiplier;
// The exact chance of every result: 2^32 values modulo 48 leave a remainder of 16, so results 0 to 15 come from one
// value more than results 16 to 47.
export function chance(r) {
  const base = Math.floor(2 ** 32 / RANGE);
  return (base + (r < 2 ** 32 % RANGE ? 1 : 0)) / 2 ** 32;
}
export function rtp(multiplier) {
  const s = SECTORS.find((x) => x.multiplier === multiplier);
  let p = 0;
  for (let r = s.from; r <= s.to; r++) p += chance(r);
  return p * multiplier;
}
