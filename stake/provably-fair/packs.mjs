// Stake Packs.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Packs".
// Reference cases: stake/audits/packs/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

// A pack holds five cards, each drawn on its own from the same 240 cards, so a card can come up more than once.
export const CARDS_PER_PACK = 5;
export const CARDS = 240;

// The 240 cards in groups of equal multiplier as [multiplier, number of cards, range of one card in 1/100,000,000],
// in the order of Stake's probability mapping: from the lowest multiplier to the highest. The first card of the
// mapping has the ID 240, the last one the ID 1. Read from Stake's calculation page and from the pay table of the
// game: stake/audits/packs/04-rtp-payouts/payouts.json.
export const GROUPS = [
  [0.01, 30, 1_200_000], [0.02, 20, 1_100_000], [0.03, 30, 500_000], [0.04, 20, 500_000], [0.1, 10, 300_000], [0.15, 10, 300_000], [0.2, 10, 300_000],
  [0.3, 10, 200_000], [0.5, 10, 200_000], [0.8, 10, 200_000], [1, 10, 30_000], [1.2, 10, 30_000], [2, 5, 60_000], [3, 5, 60_000], [4, 5, 60_000], [8, 5, 30_000],
  [10, 5, 20_000], [12, 5, 20_000], [15, 5, 20_000], [50, 5, 6_000], [75, 5, 2_400], [150, 5, 1_000], [500, 5, 300], [650, 2, 500], [1000, 2, 245], [10000, 1, 10],
];

// Every card with its ID, its multiplier and the upper end of its range, in the order of the mapping.
export const MAPPING = (() => {
  const cards = [];
  let id = CARDS;
  let upper = 0;
  for (const [multiplier, count, width] of GROUPS) {
    for (let i = 0; i < count; i++) {
      upper += width;
      cards.push({ id, multiplier, upper });
      id -= 1;
    }
  }
  return cards;
})();

// The card a float picks: the first one whose upper end the float does not exceed.
export function cardOf(float) {
  const scaled = float * 100_000_000;
  return MAPPING.find((card) => scaled <= card.upper) ?? MAPPING.at(-1);
}

// The total multiplier is the sum of the five card multipliers. Summed in whole hundredths.
export const totalMultiplier = (multipliers) => multipliers.reduce((sum, m) => sum + Math.round(m * 100), 0) / 100;

// One float per card, twenty bytes from round 0. The bet pays the bet amount times the sum of the five multipliers.
export function result(serverSeed, clientSeed, nonce) {
  const draws = floats(serverSeed, clientSeed, nonce, CARDS_PER_PACK);
  const cards = draws.map(cardOf);
  return { floats: draws, ids: cards.map((c) => c.id), multipliers: cards.map((c) => c.multiplier), multiplier: totalMultiplier(cards.map((c) => c.multiplier)) };
}

const INPUTS = 2n ** 32n;
const toNumber = (numerator, denominator) => Number((numerator * 10n ** 30n) / denominator) / 1e30;

// How many of the 2^32 floats pick each card. A float k / 2^32 lies in a range with the upper end u / 10^8 when
// k ≤ u × 2^32 / 10^8, so the count up to an upper end is that value rounded down, plus one for k = 0.
export function inputsPerCard() {
  let previous = 0n;
  return MAPPING.map((card, index) => {
    const upTo = index === MAPPING.length - 1 ? INPUTS : (BigInt(card.upper) * INPUTS) / 100_000_000n + 1n;
    const count = upTo - previous;
    previous = upTo;
    return count;
  });
}

// Exact chance of every multiplier for one card and the exact RTP. The five cards use different floats, so the
// expected total is five times the expected multiplier of one card.
export function enumerate() {
  const inputs = inputsPerCard();
  const byMultiplier = new Map();
  let hundredths = 0n;
  MAPPING.forEach((card, i) => {
    byMultiplier.set(card.multiplier, (byMultiplier.get(card.multiplier) ?? 0n) + inputs[i]);
    hundredths += inputs[i] * BigInt(Math.round(card.multiplier * 100));
  });
  const multipliers = GROUPS.map(([multiplier, count, width]) => ({ multiplier, cards: count, statedChance: (count * width) / 100_000_000, inputs: Number(byMultiplier.get(multiplier)), chance: toNumber(byMultiplier.get(multiplier), INPUTS) }));
  const perCard = toNumber(hundredths, INPUTS * 100n);
  return { cards: CARDS, multipliers, expectedPerCard: perCard, rtp: toNumber(hundredths * BigInt(CARDS_PER_PACK), INPUTS * 100n), maxMultiplier: CARDS_PER_PACK * GROUPS.at(-1)[0] };
}
