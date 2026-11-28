// Shuffle Blitz.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Game Events", section "Blitz".
// Reference cases: shuffle/audits/blitz/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
export const rankOf = (index) => RANKS[index >> 2];
export const MIN_CARDS = 5;
export const MAX_CARDS = 36;
export const RETURN = 0.98;

// One float per card, from an unlimited deck: card = floor(float × 52). The player sets how many cards are drawn.
// The bet wins when all of them are different cards.
// Shuffle also reports how many cards come before the first card that repeats an earlier one. It counts on past the
// cards of the bet, through the 52 floats the documentation generates, so for a winning bet the number is at least
// the number of cards set.
export function result(serverSeed, clientSeed, nonce, { cards }) {
  const all = floats(serverSeed, clientSeed, nonce, 52).map((f) => Math.floor(f * 52));
  const firstRepeat = all.findIndex((card, i) => all.indexOf(card) < i);
  const uniqueBeforeDuplicate = firstRepeat === -1 ? 52 : firstRepeat;
  return { cards: all.slice(0, cards), allUnique: uniqueBeforeDuplicate >= cards, uniqueBeforeDuplicate };
}

// The multiplier for n cards as an exact fraction: 0.98 divided by the chance that n cards from an unlimited deck are
// all different, 52 × 51 × … × (52 − n + 1) / 52^n. The game shows it with two decimals, cut off.
export function multiplierFraction({ cards }) {
  let numerator = 98n;
  let denominator = 100n;
  for (let i = 0; i < cards; i++) {
    numerator *= 52n;
    denominator *= BigInt(52 - i);
  }
  return [numerator, denominator];
}
export const multiplier = (settings) => {
  const [numerator, denominator] = multiplierFraction(settings);
  return Number(numerator) / Number(denominator);
};
export function enumerate(settings) {
  const m = multiplier(settings);
  return { ...settings, chance: RETURN / m, multiplier: m, rtp: RETURN };
}
// Shuffle's verifier shows the cards 0 and 1 of a rank in red and the cards 2 and 3 in black, as in Hilo. The card
// list in the Blitz section of the documentation names another order of the suits. The suit matters only in that two
// cards are the same when rank and suit agree.
export const isRed = (index) => index % 4 < 2;
