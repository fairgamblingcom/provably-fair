// Stake Wheel.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Wheel".
// Reference cases: stake/audits/wheel/02-rng/reference-cases.json.
import { floats, inputsPerIndex } from "./core.mjs";

export const SEGMENTS = [10, 20, 30, 40, 50];
export const RISKS = ["low", "medium", "high"];

// The multiplier of every segment, by number of segments and risk level, exactly as in Stake's documentation.
// The game states for every multiplier how many segments carry it. These counts are on the screenshots
// stake/audits/wheel/03-game-logic/04b-table-*.png and equal the counts in these tables.
export const PAYOUTS = {
  10: {
    low: [1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0],
    medium: [0, 1.9, 0, 1.5, 0, 2, 0, 1.5, 0, 3],
    high: [0, 0, 0, 0, 0, 0, 0, 0, 0, 9.9],
  },
  20: {
    low: [1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0, 1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0],
    medium: [1.5, 0, 2, 0, 2, 0, 2, 0, 1.5, 0, 3, 0, 1.8, 0, 2, 0, 2, 0, 2, 0],
    high: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 19.8],
  },
  30: {
    low: [1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0, 1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0, 1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0],
    medium: [1.5, 0, 1.5, 0, 2, 0, 1.5, 0, 2, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 2, 0, 1.7, 0, 4, 0, 1.5, 0, 2, 0],
    high: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 29.7],
  },
  40: {
    low: [1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0, 1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0, 1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0, 1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0],
    medium: [2, 0, 3, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 2, 0, 1.6, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 1.5, 0],
    high: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 39.6],
  },
  50: {
    low: [1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0, 1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0, 1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0, 1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0, 1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0],
    medium: [2, 0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 1.5, 0, 2, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 1.5, 0, 1.5, 0, 5, 0, 1.5, 0, 2, 0, 1.5, 0],
    high: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 49.5],
  },
};

// One float: index = floor(float × segments). The index is the position in the table of the setting.
export function result(serverSeed, clientSeed, nonce, { segments, risk }) {
  const [float] = floats(serverSeed, clientSeed, nonce, 1);
  const index = Math.floor(float * segments);
  return { float, index, multiplier: PAYOUTS[segments][risk][index] };
}

// Exact chance of every multiplier and exact RTP of one setting, counted over all 2^32 floats. 2^32 is not a
// multiple of 10, so some segments are reached by one float more than others. The multipliers have one decimal at
// most, so the RTP is summed in whole tenths.
export function enumerate({ segments, risk }) {
  const table = PAYOUTS[segments][risk];
  const inputs = inputsPerIndex(segments);
  const byMultiplier = new Map();
  let tenths = 0n;
  table.forEach((pays, index) => {
    const entry = byMultiplier.get(pays) ?? { multiplier: pays, segments: 0, inputs: 0n };
    entry.segments += 1;
    entry.inputs += inputs[index];
    byMultiplier.set(pays, entry);
    tenths += inputs[index] * BigInt(Math.round(pays * 10));
  });
  return {
    segments,
    risk,
    multipliers: [...byMultiplier.values()].sort((a, b) => a.multiplier - b.multiplier).map((e) => ({ multiplier: e.multiplier, segments: e.segments, statedChance: e.segments / segments, chance: Number(e.inputs) / 2 ** 32 })),
    maxMultiplier: Math.max(...table),
    rtp: Number(tenths) / (10 * 2 ** 32),
  };
}

export { inputsPerIndex };
