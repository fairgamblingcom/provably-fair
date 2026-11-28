// Stake Bars.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Bars".
// Reference cases: stake/audits/bars/02-rng/reference-cases.json.
import { byteStream, bytesToFloat } from "./core.mjs";

export const DIFFICULTIES = ["easy", "medium", "hard", "expert"];
// The board has 30 bars in six rows of five, numbered 1 to 30 from left to right, top to bottom. The player picks 1
// to 5 of them.
export const BARS = 30;
export const MAX_PICKS = 5;

// The multipliers of each difficulty as [multiplier, chance in millionths], in the order of Stake's cumulative
// probability: from the lowest multiplier to the highest. Read from the game and from Stake's calculation page:
// stake/audits/bars/04-rtp-payouts/payouts.json names a screenshot for every row.
export const TABLES = {
  easy: [[0.4, 350000], [0.6, 350000], [1.2, 150000], [1.5, 80000], [3, 50000], [9, 20000]],
  medium: [[0.3, 350000], [0.6, 350000], [1.2, 150000], [1.4, 100000], [3, 30000], [6, 15000], [33, 5000]],
  hard: [[0.1, 470000], [0.3, 310000], [1.2, 120000], [2.4, 60000], [6, 30000], [12, 8000], [75, 1800], [705, 200]],
  expert: [[0, 500000], [0.2, 400000], [1.5, 60000], [6, 25000], [9, 10000], [30, 4000], [150, 800], [1200, 150], [3000, 50]],
};

// The multiplier a float picks: the upper end of each range is the running sum of the chances, and the float
// belongs to the first range whose upper end it does not exceed.
export function indexOf(table, float) {
  let upper = 0;
  for (let index = 0; index < table.length; index++) {
    upper += table[index][1];
    if (float * 1_000_000 <= upper) return index;
  }
  return table.length - 1;
}

// One float per bar, 30 floats and 120 bytes, so the stream runs over rounds 0 to 3. Bar 1 uses the first float.
// All 30 multipliers are fixed when the bet is placed, and the game reveals them all after the round.
export function result(serverSeed, clientSeed, nonce, { difficulty }) {
  const stream = byteStream(serverSeed, clientSeed, nonce);
  const draws = Array.from({ length: BARS }, () => bytesToFloat([stream.next().value, stream.next().value, stream.next().value, stream.next().value]));
  return { floats: draws, multipliers: draws.map((float) => TABLES[difficulty][indexOf(TABLES[difficulty], float)][0]) };
}

// The bet is split evenly over the picked bars: the total multiplier is the sum of their multipliers divided by the
// number of picks. Stake pays the bet amount times this value, not rounded.
export const totalMultiplier = (multipliers, picks) => picks.reduce((sum, bar) => sum + Math.round(multipliers[bar - 1] * 100), 0) / 100 / picks.length;
// The game shows the multiplier of a bar divided by the number of picks and cut to two decimals: 1.5 / 4 is 0.37×.
export const shownOnBar = (multiplier, picks) => Math.floor((Math.round(multiplier * 100) + 1e-9) / picks) / 100;

const INPUTS = 2n ** 32n;
const toNumber = (numerator, denominator) => Number((numerator * 10n ** 30n) / denominator) / 1e30;

// How many of the 2^32 floats pick each multiplier of a table.
export function inputsPerMultiplier(table) {
  let upper = 0n;
  let previous = 0n;
  return table.map(([, millionths], index) => {
    upper += BigInt(millionths);
    const upTo = index === table.length - 1 ? INPUTS : (upper * INPUTS) / 1_000_000n + 1n;
    const count = upTo - previous;
    previous = upTo;
    return count;
  });
}

// Exact chance of every multiplier and exact RTP of one difficulty. Every bar has its own float and the same table,
// so the expected total is the expected multiplier of one bar, whichever bars and however many are picked.
export function enumerate({ difficulty }) {
  const table = TABLES[difficulty];
  const inputs = inputsPerMultiplier(table);
  let hundredths = 0n;
  const multipliers = table.map(([multiplier, millionths], i) => {
    hundredths += inputs[i] * BigInt(Math.round(multiplier * 100));
    return { multiplier, statedChance: millionths / 1_000_000, inputs: Number(inputs[i]), chance: toNumber(inputs[i], INPUTS) };
  });
  return { difficulty, multipliers, maxMultiplier: table.at(-1)[0], rtp: toNumber(hundredths, INPUTS * 100n) };
}
