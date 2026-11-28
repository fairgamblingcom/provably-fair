// Duel Hilo.
// Specification: duel/docs/provably-fair-2026-11-24.md, "Calculation Code of the Verifier", section "Hilo". The cards
// are drawn in cards.mjs, cursor 0 for the first card after the start card; a skipped card uses its cursor too.
import { CARDS, card, cards } from "./cards.mjs";

export { CARDS, card, cards };

// In the game the ace is the lowest card: A = 1 up to K = 13.
export const rank = (c) => ({ A: 1, J: 11, Q: 12, K: 13 })[c.replace(/[DHSC]$/, "")] ?? Number(c.replace(/[DHSC]$/, ""));

// Chances of the two guesses on a card of rank r. In between: "Higher or Same" and "Lower or Same". On the ace the
// game offers "Higher" and "Same", on the king "Same" and "Lower".
export function guesses(r) {
  if (r === 1) return { upper: { label: "Higher", ranks: 12 }, lower: { label: "Same", ranks: 1 } };
  if (r === 13) return { upper: { label: "Same", ranks: 1 }, lower: { label: "Lower", ranks: 12 } };
  return { upper: { label: "Higher or Same", ranks: 14 - r }, lower: { label: "Lower or Same", ranks: r } };
}
export function wins(r, side, next) {
  if (r === 1) return side === "upper" ? next > 1 : next === 1;
  if (r === 13) return side === "upper" ? next === 13 : next < 13;
  return side === "upper" ? next >= r : next <= r;
}
// What a winning guess multiplies the round by, as the game pays it: 13 divided by the number of winning ranks.
export const factor = (r, side) => 13 / guesses(r)[side].ranks;
