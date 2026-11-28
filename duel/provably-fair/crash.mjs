// Duel Crash.
// Specification: duel/docs/provably-fair-2026-11-24.md, "Calculation Code of the Verifier", section "Crash".
import { createHmac } from "node:crypto";

// Every round has its own server seed, committed as the SHA-256 of its bytes before the round, and the randomness of
// one drand round published after the bets close. The drand value (hex) is turned into bytes and read as UTF-8 text,
// as Duel's code does; bytes that are not valid UTF-8 become the replacement character U+FFFD.
export const drandText = (drandHex) => new TextDecoder("utf-8").decode(Buffer.from(drandHex, "hex"));
export function crashPoint(serverSeed, drandHex) {
  const digest = createHmac("sha256", Buffer.from(serverSeed, "hex")).update(`${drandText(drandHex)}:0`, "utf8").digest("hex");
  const value = parseInt(digest.slice(0, 8), 16);
  return Math.max(1, (2 ** 32 / (value + 1)) * (1 - 0.001));
}
// Chance that a round reaches the target t: the 32-bit values whose result is at least t.
export function reach(t) {
  if (t <= 1) return 1;
  const maxValue = Math.floor((2 ** 32 * 0.999) / t - 1);
  let v = maxValue;
  while ((2 ** 32 / (v + 2)) * 0.999 >= t) v += 1;
  while (v >= 0 && (2 ** 32 / (v + 1)) * 0.999 < t) v -= 1;
  return (v + 1) / 2 ** 32;
}
