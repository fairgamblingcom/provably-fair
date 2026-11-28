// Duel Dice.
// Specification: duel/docs/provably-fair-2026-11-24.md, "Calculation Code of the Verifier", section "Dice".
// Reference cases: duel/audits/dice/02-rng/reference-cases.json.
import { fairIndex, hmacHex } from "./core.mjs";

// The roll is 0 to 10,000, shown divided by 100. Values of the digest that would favour some rolls are skipped.
export const OUTCOMES = 10001;
export function result(serverSeed, clientSeed, nonce) {
  const hex = hmacHex(serverSeed, `${clientSeed}:${nonce}`);
  const r = fairIndex(hex, OUTCOMES);
  return { hex, offset: r.offset, value: r.index, roll: r.index / 100 };
}

// Roll Over T wins above T, Roll Under T below T. A win pays 0.999 × 10,001 / (winning rolls): the multiplier the game
// shows with four decimals, paid without rounding (bets 7, 10, 12 and 15 of the session, to nine decimals).
export const RETURN = 0.999;
export function winningRolls({ direction, target }) {
  const t = Math.round(target * 100);
  return direction === "over" ? OUTCOMES - 1 - t : t;
}
export const wins = (value, { direction, target }) => (direction === "over" ? value > Math.round(target * 100) : value < Math.round(target * 100));
export const multiplier = (settings) => (RETURN * OUTCOMES) / winningRolls(settings);
// Every roll has the same chance, so every setting returns exactly 99.9 %.
export const rtp = (settings) => (winningRolls(settings) / OUTCOMES) * multiplier(settings);
