// Stake Cases.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Cases".
// Reference cases: stake/audits/cases/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

export const DIFFICULTIES = ["easy", "medium", "hard", "expert"];

// The cases of each difficulty as [multiplier, chance in millionths], in the order of Stake's cumulative probability:
// from the lowest multiplier to the highest. Read from the pay table of the game and from Stake's calculation page:
// stake/audits/cases/04-rtp-payouts/payouts.json names a screenshot for every table.
export const TABLES = {
  easy: [[0.1, 410000], [0.4, 350000], [1.09, 100000], [2, 70000], [3, 40000], [10, 20000], [23, 10000]],
  medium: [[0, 300000], [0.2, 270000], [0.4, 180000], [1.5, 130000], [2, 60000], [3.5, 30000], [7.5, 15000], [10, 8500], [15, 4000], [41, 1500], [115, 1000]],
  hard: [[0, 350000], [0.2, 250000], [0.4, 120000], [0.8, 100000], [1.5, 100000], [3, 50000], [8, 20000], [10, 4000], [15, 3000], [35, 2000], [50, 400], [100, 300], [250, 150], [495, 100], [1000, 50]],
  expert: [[0, 353900], [0.15, 200000], [0.3, 150000], [0.7, 150000], [1.5, 80000], [5, 30000], [7, 20000], [10, 8000], [15, 5000], [20, 2000], [50, 400], [75, 300], [100, 200], [250, 100], [460, 50], [850, 30], [1500, 12], [3500, 6], [10000, 2]],
};

// The case a float picks: the upper end of each case's range is the running sum of the chances, and the float
// belongs to the first range whose upper end it does not exceed.
export function caseOf(table, float) {
  let upper = 0;
  for (let index = 0; index < table.length; index++) {
    upper += table[index][1];
    if (float * 1_000_000 <= upper) return index;
  }
  return table.length - 1;
}

// One float, four bytes from round 0. The bet pays the bet amount times the multiplier of the case.
export function result(serverSeed, clientSeed, nonce, { difficulty }) {
  const [float] = floats(serverSeed, clientSeed, nonce, 1);
  const index = caseOf(TABLES[difficulty], float);
  return { float, case: index, multiplier: TABLES[difficulty][index][0] };
}

const INPUTS = 2n ** 32n;
const toNumber = (numerator, denominator) => Number((numerator * 10n ** 30n) / denominator) / 1e30;

// How many of the 2^32 floats pick each case. A float k / 2^32 lies in a range with the upper end u / 1,000,000 when
// k ≤ u × 2^32 / 1,000,000, so the count up to an upper end is that value rounded down, plus one for k = 0.
export function inputsPerCase(table) {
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

// Exact chance of every case and exact RTP of one difficulty, over all 2^32 floats. Multipliers have two decimals at
// most, so the RTP is summed in whole hundredths.
export function enumerate({ difficulty }) {
  const table = TABLES[difficulty];
  const inputs = inputsPerCase(table);
  let hundredths = 0n;
  const cases = table.map(([multiplier, millionths], i) => {
    hundredths += inputs[i] * BigInt(Math.round(multiplier * 100));
    return { multiplier, statedChance: millionths / 1_000_000, inputs: Number(inputs[i]), chance: toNumber(inputs[i], INPUTS) };
  });
  return { difficulty, cases, maxMultiplier: table.at(-1)[0], rtp: toNumber(hundredths, INPUTS * 100n) };
}
