// Stake Hilo.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Blackjack, Hilo & Baccarat".
// Reference cases: stake/audits/hilo/02-rng/reference-cases.json.
import { CARDS, byteStream, bytesToFloat, inputsPerIndex } from "./core.mjs";

// The ranks from the lowest to the highest: the ace is 1, the king 13.
export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
// Stake's card order runs by rank from 2 to ace, four suits each: index 0 to 3 are the twos, 48 to 51 the aces.
export const rankOf = (index) => (Math.floor(index / 4) + 1) % 13 + 1;
// The multiplier before the first guess. Every winning guess multiplies it by 13 / the number of winning ranks.
export const RETURN = 0.99;
// A game can draw up to 52 cards.
export const MAX_CARDS = 52;

// The cards of a game in the order they are drawn: card = floor(float × 52), from an unlimited number of decks. The
// start card is not one of them: the player sets it with the bet, and the game proposes the last card of the game
// before. Every guess and every skip draws the next card of this list.
export function result(serverSeed, clientSeed, nonce, count = MAX_CARDS) {
  const stream = byteStream(serverSeed, clientSeed, nonce);
  const indexes = Array.from({ length: count }, () => Math.floor(bytesToFloat([stream.next().value, stream.next().value, stream.next().value, stream.next().value]) * 52));
  return { indexes, cards: indexes.map((i) => CARDS[i]), ranks: indexes.map(rankOf) };
}

// The two guesses the game offers on a card of rank r. On an ace "higher" means strictly higher and the other guess
// is "same"; on a king "lower" means strictly lower and the other guess is "same"; on every other card the guesses
// are "higher or same" and "lower or same". Each guess is the list of ranks of the next card that win it.
export function guesses(rank) {
  const all = Array.from({ length: 13 }, (_, i) => i + 1);
  if (rank === 1) return { higher: all.filter((r) => r > 1), lower: [1] };
  if (rank === 13) return { higher: [13], lower: all.filter((r) => r < 13) };
  return { higher: all.filter((r) => r >= rank), lower: all.filter((r) => r <= rank) };
}

// Plays a list of actions ("higher", "lower", "skip") from a start rank against the ranks drawn. Returns the total
// multiplier after every action: 0.99 × the product of 13 / winning ranks over the guesses won so far. A skip
// changes nothing, and a wrong guess ends the game with 0.
export function play(startRank, ranks, actions) {
  let current = startRank;
  let multiplier = RETURN;
  const steps = [];
  for (let i = 0; i < actions.length; i++) {
    const next = ranks[i];
    if (actions[i] !== "skip") {
      const winning = guesses(current)[actions[i]];
      if (!winning.includes(next)) {
        steps.push({ action: actions[i], rank: next, multiplier: 0 });
        return { lost: true, steps, multiplier: 0 };
      }
      multiplier *= 13 / winning.length;
    }
    steps.push({ action: actions[i], rank: next, multiplier });
    current = next;
  }
  return { lost: false, steps, multiplier };
}

const INPUTS = 2n ** 32n;
const toNumber = (numerator, denominator) => Number((numerator * 10n ** 30n) / denominator) / 1e30;

// How many of the 2^32 floats give each rank, ace first.
export function inputsPerRank() {
  const perIndex = inputsPerIndex(52);
  const perRank = Array.from({ length: 13 }, () => 0n);
  perIndex.forEach((count, index) => (perRank[rankOf(index) - 1] += count));
  return perRank;
}

// Exact chance and RTP of one guess as the first guess of a game: { rank, guess }.
export function enumerate({ rank, guess }) {
  const perRank = inputsPerRank();
  const winning = guesses(rank)[guess];
  const inputs = winning.reduce((sum, r) => sum + perRank[r - 1], 0n);
  const chance = toNumber(inputs, INPUTS);
  const multiplier = (RETURN * 13) / winning.length;
  return { rank: RANKS[rank - 1], guess, winningRanks: winning.length, statedChance: winning.length / 13, chance, multiplier, rtp: chance * multiplier, factorOfLaterGuess: (chance * 13) / winning.length };
}

export { inputsPerIndex };
