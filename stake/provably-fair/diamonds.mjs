// Stake Diamonds.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Diamonds".
// Reference cases: stake/audits/diamonds/02-rng/reference-cases.json.
import { floats, inputsPerIndex } from "./core.mjs";

// Index 0 to 6, in the order of Stake's documentation.
export const GEMS = ["green", "purple", "yellow", "red", "cyan", "pink", "blue"];
export const DEALT = 5;

// The payout by how the five gems group, as the game shows it, from five of a kind down to five different gems.
// Stake's documentation does not give these multipliers. Every row is on a screenshot:
// stake/audits/diamonds/03-game-logic/01b-row-*.png.
export const PAYOUTS = [
  { groups: [5], name: "five of a kind", multiplier: 50 },
  { groups: [4, 1], name: "four of a kind", multiplier: 5 },
  { groups: [3, 2], name: "full house", multiplier: 4 },
  { groups: [3, 1, 1], name: "three of a kind", multiplier: 3 },
  { groups: [2, 2, 1], name: "two pairs", multiplier: 2 },
  { groups: [2, 1, 1, 1], name: "one pair", multiplier: 0.1 },
  { groups: [1, 1, 1, 1, 1], name: "five different gems", multiplier: 0 },
];

// How many gems of each kind there are, largest group first: [3, 1, 1] is three of a kind.
const groupsOf = (indexes) => {
  const counts = new Map();
  for (const index of indexes) counts.set(index, (counts.get(index) ?? 0) + 1);
  return [...counts.values()].sort((a, b) => b - a);
};
const rowOf = (indexes) => PAYOUTS.findIndex((p) => p.groups.join() === groupsOf(indexes).join());

// One float per gem: index = floor(float × 7). The five gems are dealt in this order.
export function result(serverSeed, clientSeed, nonce) {
  const draws = floats(serverSeed, clientSeed, nonce, DEALT);
  const indexes = draws.map((f) => Math.floor(f * GEMS.length));
  const row = PAYOUTS[rowOf(indexes)];
  return { floats: draws, indexes, gems: indexes.map((i) => GEMS[i]), hand: row.name, multiplier: row.multiplier };
}

// Exact chance of every payout row and the exact RTP, counted over all 2^32 values of each of the five floats.
// 2^32 is not a multiple of 7, so four gems are produced by one float more than the other three. The multipliers
// have one decimal at most, so the RTP is summed in whole tenths.
export function enumerate() {
  const inputs = inputsPerIndex(GEMS.length);
  const weights = PAYOUTS.map(() => 0n);
  const hands = PAYOUTS.map(() => 0);
  const deal = (indexes, weight) => {
    if (indexes.length === DEALT) {
      const row = rowOf(indexes);
      weights[row] += weight;
      hands[row] += 1;
      return;
    }
    for (let i = 0; i < GEMS.length; i++) deal([...indexes, i], weight * inputs[i]);
  };
  deal([], 1n);
  const all = 2n ** 160n;
  const toNumber = (numerator) => Number((numerator * 10n ** 30n) / all) / 1e30;
  let tenths = 0n;
  const rows = PAYOUTS.map((p, row) => {
    tenths += weights[row] * BigInt(Math.round(p.multiplier * 10));
    return { ...p, hands: hands[row], statedChance: hands[row] / GEMS.length ** DEALT, chance: toNumber(weights[row]) };
  });
  return { hands: GEMS.length ** DEALT, inputsPerGem: inputs.map(Number), rows, rtp: toNumber(tenths) / 10 };
}

export { inputsPerIndex };
