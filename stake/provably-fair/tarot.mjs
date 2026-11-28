// Stake Tarot.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Tarot".
// Reference cases: stake/audits/tarot/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

export const DIFFICULTIES = ["easy", "medium", "hard", "expert"];
// Three cards are dealt from left to right: a grey Minor Arcana card, a gold Major Arcana card, a grey Minor Arcana
// card.
export const DECKS = ["minor", "major", "minor"];

// The cards of each deck as [multiplier, chance in thousandths], in the order of Stake's probability mapping: from
// the lowest multiplier to the highest. A float picks the first card whose share of the range it falls into.
// Read from the pay table of the game and from Stake's calculation page:
// stake/audits/tarot/04-rtp-payouts/payouts.json names a screenshot for every table.
export const TABLES = {
  easy: {
    minor: [[0, 100], [0.4, 600], [1.1, 100], [1.5, 100], [2, 100]],
    major: [[1, 510], [2, 220], [3, 100], [4, 100], [5, 70]],
  },
  medium: {
    minor: [[0, 190], [0.3, 500], [0.6, 150], [2, 90], [4, 70]],
    major: [[1, 550], [2, 230], [3, 130], [5, 60], [10, 30]],
  },
  hard: {
    minor: [[0, 260], [0.15, 400], [0.55, 200], [2, 90], [7, 50]],
    major: [[1, 600], [2, 260], [4, 100], [8, 30], [24, 10]],
  },
  expert: {
    minor: [[0, 470], [0.15, 200], [0.35, 200], [3, 100], [10, 30]],
    major: [[1, 600], [2, 300], [5, 80], [10, 15], [50, 5]],
  },
};

// The card a float picks: the upper end of each card's range is the running sum of the chances, and the float
// belongs to the first range whose upper end it does not exceed.
export function cardOf(table, float) {
  let upper = 0;
  for (let index = 0; index < table.length; index++) {
    upper += table[index][1];
    if (float * 1000 <= upper) return index;
  }
  return table.length - 1;
}

// The final multiplier is the product of the three card multipliers. Computed in whole hundredths, so that
// 0.4 × 5 × 1.5 is exactly 3. Stake pays the bet amount times this product, which can have up to six decimals.
export const finalMultiplier = (multipliers) => multipliers.reduce((product, m) => product * Math.round(m * 100), 1) / 1e6;

// One float per card, twelve bytes from round 0.
export function result(serverSeed, clientSeed, nonce, { difficulty }) {
  const draws = floats(serverSeed, clientSeed, nonce, DECKS.length);
  const cards = draws.map((float, i) => cardOf(TABLES[difficulty][DECKS[i]], float));
  const multipliers = cards.map((card, i) => TABLES[difficulty][DECKS[i]][card][0]);
  return { floats: draws, cards, multipliers, multiplier: finalMultiplier(multipliers) };
}

const INPUTS = 2n ** 32n;
const toNumber = (numerator, denominator) => Number((numerator * 10n ** 30n) / denominator) / 1e30;

// How many of the 2^32 floats pick each card of a table. A float k / 2^32 lies in a range with the upper end u / 1000
// when k ≤ u × 2^32 / 1000, so the count up to an upper end is that value rounded down, plus one for k = 0.
export function inputsPerCard(table) {
  let upper = 0n;
  let previous = 0n;
  return table.map(([, thousandths], index) => {
    upper += BigInt(thousandths);
    const upTo = index === table.length - 1 ? INPUTS : (upper * INPUTS) / 1000n + 1n;
    const count = upTo - previous;
    previous = upTo;
    return count;
  });
}

// Exact chance of every final multiplier and exact RTP of one difficulty, over all 2^96 triples of floats.
export function enumerate({ difficulty }) {
  const { minor, major } = TABLES[difficulty];
  const minorInputs = inputsPerCard(minor);
  const majorInputs = inputsPerCard(major);
  const all = INPUTS ** 3n;
  const byMultiplier = new Map();
  let millionths = 0n;
  minor.forEach(([a], i) => {
    major.forEach(([b], j) => {
      minor.forEach(([c], k) => {
        const weight = minorInputs[i] * majorInputs[j] * minorInputs[k];
        const product = BigInt(Math.round(a * 100)) * BigInt(Math.round(b * 100)) * BigInt(Math.round(c * 100));
        byMultiplier.set(Number(product) / 1e6, (byMultiplier.get(Number(product) / 1e6) ?? 0n) + weight);
        millionths += weight * product;
      });
    });
  });
  const finals = [...byMultiplier].sort((x, y) => y[0] - x[0]).map(([multiplier, weight]) => ({ multiplier, chance: toNumber(weight, all) }));
  const deck = (table, inputs) => table.map(([multiplier, thousandths], i) => ({ multiplier, statedChance: thousandths / 1000, chance: toNumber(inputs[i], INPUTS) }));
  return { difficulty, minor: deck(minor, minorInputs), major: deck(major, majorInputs), finals, maxMultiplier: finals[0].multiplier, rtp: toNumber(millionths, all * 1_000_000n) };
}
