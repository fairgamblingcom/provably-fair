// Shuffle Hilo.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Game Events", section "Hilo".
// Reference cases: shuffle/audits/hilo/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

// The cards in the order of the documentation: four suits of 2, then of 3, up to four aces.
const SUITS = ["♦", "♥", "♠", "♣"];
const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
export const CARDS = RANKS.flatMap((rank) => SUITS.map((suit) => suit + rank));
export const rankOf = (index) => RANKS[index >> 2];
// The value of a card in the game: the ace is the lowest card with 1, the king the highest with 13.
export const valueOf = (index) => (index >> 2 === 12 ? 1 : (index >> 2) + 2);
export const isRed = (index) => index % 4 < 2;
export const RETURN = 0.99;

// The cards a round draws, in order: card = floor(float × 52), one float each, from an unlimited deck. The start card
// of a round is not among them. The game takes it from the page: the last card of the round before, or a card the
// player swapped in with Skip before the bet.
export function result(serverSeed, clientSeed, nonce, { cards }) {
  const draws = floats(serverSeed, clientSeed, nonce, cards);
  return { floats: draws, cards: draws.map((f) => Math.floor(f * 52)) };
}

// The two guesses at a card, each with the number of the 13 ranks that win. On an ace the guesses are "higher" and
// "same", on a king "same" and "lower", on every other card "higher or same" and "lower or same".
export function guesses(value) {
  if (value === 1) return { up: { label: "higher", ranks: 12 }, down: { label: "same", ranks: 1 } };
  if (value === 13) return { up: { label: "same", ranks: 1 }, down: { label: "lower", ranks: 12 } };
  return { up: { label: "higher or same", ranks: 14 - value }, down: { label: "lower or same", ranks: value } };
}
export function wins(current, next, choice) {
  if (current === 1) return choice === "up" ? next > 1 : next === 1;
  if (current === 13) return choice === "up" ? next === 13 : next < 13;
  return choice === "up" ? next >= current : next <= current;
}

// The outcome of a round: `choices` holds "up", "down" or "skip", one per card drawn. A correct guess multiplies
// the multiplier by 13 / ranks that win, a skip leaves it, a wrong guess ends the round. The multiplier starts at 0.99
// with the first guess, so the house edge is taken once. Returned as an exact fraction per step.
export function play(startCard, cards, choices) {
  let current = valueOf(startCard);
  let fraction = [99n, 100n];
  let guessed = false;
  const steps = [];
  for (let i = 0; i < choices.length; i++) {
    const next = valueOf(cards[i]);
    if (choices[i] === "skip") steps.push({ card: cards[i], choice: "skip", multiplier: guessed ? fraction : null });
    else {
      const { ranks } = guesses(current)[choices[i]];
      if (!wins(current, next, choices[i])) {
        steps.push({ card: cards[i], choice: choices[i], multiplier: [0n, 1n] });
        return { lost: true, steps, multiplier: [0n, 1n] };
      }
      fraction = [fraction[0] * 13n, fraction[1] * BigInt(ranks)];
      guessed = true;
      steps.push({ card: cards[i], choice: choices[i], multiplier: fraction });
    }
    current = next;
  }
  return { lost: false, steps, multiplier: guessed ? fraction : [0n, 1n] };
}
