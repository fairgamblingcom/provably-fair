// Stake Baccarat.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Blackjack, Hilo & Baccarat".
// Reference cases: stake/audits/baccarat/02-rng/reference-cases.json.
import { CARDS, floats, inputsPerIndex } from "./core.mjs";

// Six floats make six cards: card = floor(float × 52), from an unlimited number of decks, so every card has the same
// chance at every draw. Cards 1 and 2 go to the player, cards 3 and 4 to the banker. Card 5 and card 6 are third
// cards and are only used when the rules below ask for them.
export const DRAWS = 6;
// The value of a card: ace 1, two to nine their number, ten and the pictures 0. A hand counts the last digit of the
// sum of its cards.
export const valueOf = (index) => {
  const rank = Math.floor(index / 4);
  return rank === 12 ? 1 : rank <= 7 ? rank + 2 : 0;
};
const total = (cards) => cards.reduce((sum, card) => sum + valueOf(card), 0) % 10;

// The fixed rules of baccarat. With 8 or 9 on either hand after two cards nobody draws. Otherwise the player draws
// on 0 to 5. If the player stood, the banker draws on 0 to 5. If the player drew, the banker draws depending on its
// own total and on the value of the player's third card.
export function deal(indexes) {
  const player = [indexes[0], indexes[1]];
  const banker = [indexes[2], indexes[3]];
  let next = 4;
  if (total(player) < 8 && total(banker) < 8) {
    let playerThird = null;
    if (total(player) <= 5) {
      playerThird = valueOf(indexes[next]);
      player.push(indexes[next]);
      next += 1;
    }
    const b = total(banker);
    const bankerDraws =
      playerThird === null
        ? b <= 5
        : b <= 2 || (b === 3 && playerThird !== 8) || (b === 4 && playerThird >= 2 && playerThird <= 7) || (b === 5 && playerThird >= 4 && playerThird <= 7) || (b === 6 && playerThird >= 6 && playerThird <= 7);
    if (bankerDraws) {
      banker.push(indexes[next]);
      next += 1;
    }
  }
  const playerTotal = total(player);
  const bankerTotal = total(banker);
  return { player, banker, playerTotal, bankerTotal, winner: playerTotal > bankerTotal ? "player" : bankerTotal > playerTotal ? "banker" : "tie", cardsUsed: next };
}

export function result(serverSeed, clientSeed, nonce) {
  const draws = floats(serverSeed, clientSeed, nonce, DRAWS);
  const indexes = draws.map((float) => Math.floor(float * 52));
  const round = deal(indexes);
  return { floats: draws, indexes, cards: indexes.map((i) => CARDS[i]), ...round, playerCards: round.player.map((i) => CARDS[i]), bankerCards: round.banker.map((i) => CARDS[i]) };
}

// What one unit on each field pays back, stake included. Player pays 1 to 1, banker 0.95 to 1, tie 8 to 1. When the
// round is a tie, the stakes on player and banker are returned.
export const PAYS = { player: 2, banker: 1.95, tie: 9 };
export function payout(winner, chips) {
  let paid = 0;
  for (const [field, amount] of Object.entries(chips)) {
    if (field === winner) paid += amount * PAYS[field];
    else if (winner === "tie") paid += amount;
  }
  return paid;
}

// Exact chance of the three results and exact RTP of the three fields, over all six floats. The value of a card
// depends on its rank only, so the count runs over the ten values with their exact numbers of floats.
export function enumerate() {
  const perIndex = inputsPerIndex(52);
  const perValue = Array.from({ length: 10 }, () => 0n);
  // One index of each value stands for all cards of that value.
  const sample = Array.from({ length: 10 }, () => 0);
  perIndex.forEach((count, index) => {
    perValue[valueOf(index)] += count;
    sample[valueOf(index)] = index;
  });
  const weights = { player: 0n, banker: 0n, tie: 0n };
  const walk = (depth, picked, weight) => {
    if (depth === DRAWS) {
      weights[deal(picked).winner] += weight;
      return;
    }
    for (let value = 0; value < 10; value++) walk(depth + 1, [...picked, sample[value]], weight * perValue[value]);
  };
  walk(0, [], 1n);
  const all = (2n ** 32n) ** BigInt(DRAWS);
  const toNumber = (numerator) => Number((numerator * 10n ** 30n) / all) / 1e30;
  const chance = { player: toNumber(weights.player), banker: toNumber(weights.banker), tie: toNumber(weights.tie) };
  return {
    chance,
    rtp: { player: chance.player * PAYS.player + chance.tie, banker: chance.banker * PAYS.banker + chance.tie, tie: chance.tie * PAYS.tie },
  };
}

export { inputsPerIndex };
