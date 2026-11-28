// Gamdom Plinko.
// Specification: gamdom/docs/provably-fair-2026-11-24.md, "Sample Code", section "Plinko".
// Reference cases: gamdom/audits/plinko/02-rng/reference-cases.json.
import { digestHex, uniform40 } from "./core.mjs";

// The cumulative chances of the buckets in millionths, per row count, as in the sample code.
export const PROBABILITIES = {
  8: [3906, 35156, 144531, 363281, 636719, 855469, 964844, 996094, 1000000],
  9: [1953, 19531, 89844, 253906, 500000, 746094, 910156, 980469, 998047, 1000000],
  10: [977, 10743, 54688, 171875, 376953, 623047, 828125, 945312, 989257, 999023, 1000000],
  11: [488, 5859, 32714, 113281, 274414, 500000, 725586, 886719, 967286, 994141, 999512, 1000000],
  12: [244, 3174, 19287, 72998, 193848, 387207, 612793, 806152, 927002, 980713, 996826, 999756, 1000000],
  13: [122, 1709, 11230, 46143, 133423, 290527, 500000, 709473, 866577, 953857, 988770, 998291, 999878, 1000000],
  14: [61, 915, 6469, 28686, 89782, 211974, 395263, 604737, 788026, 910218, 971314, 993531, 999085, 999939, 1000000],
  15: [31, 489, 3693, 17579, 59235, 150879, 303619, 500000, 696381, 849121, 940765, 982421, 996307, 999511, 999969, 1000000],
  16: [15, 259, 2090, 10635, 38406, 105056, 227248, 401809, 598191, 772752, 894944, 961594, 989365, 997910, 999741, 999985, 1000000],
};

// The multipliers per risk and row count, as in the sample code and as the game shows them
// (gamdom/audits/plinko/03-game-logic, one screenshot per table).
export const TABLES = {
  low: {
    8: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
    9: [5.6, 2, 1.6, 1, 0.7, 0.7, 1, 1.6, 2, 5.6],
    10: [8.9, 3, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 3, 8.9],
    11: [8.4, 3, 1.9, 1.3, 1, 0.7, 0.7, 1, 1.3, 1.9, 3, 8.4],
    12: [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10],
    13: [8.1, 4, 3, 1.9, 1.2, 0.9, 0.7, 0.7, 0.9, 1.2, 1.9, 3, 4, 8.1],
    14: [7.1, 4, 1.9, 1.4, 1.3, 1.1, 1, 0.5, 1, 1.1, 1.3, 1.4, 1.9, 4, 7.1],
    15: [15, 8, 3, 2, 1.5, 1.1, 1, 0.7, 0.7, 1, 1.1, 1.5, 2, 3, 8, 15],
    16: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
  },
  medium: {
    8: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
    9: [18, 4, 1.7, 0.9, 0.5, 0.5, 0.9, 1.7, 4, 18],
    10: [22, 5, 2, 1.4, 0.6, 0.4, 0.6, 1.4, 2, 5, 22],
    11: [24, 6, 3, 1.8, 0.7, 0.5, 0.5, 0.7, 1.8, 3, 6, 24],
    12: [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33],
    13: [43, 13, 6, 3, 1.3, 0.7, 0.4, 0.4, 0.7, 1.3, 3, 6, 13, 43],
    14: [58, 15, 7, 4, 1.9, 1, 0.5, 0.2, 0.5, 1, 1.9, 4, 7, 15, 58],
    15: [88, 18, 11, 5, 3, 1.3, 0.5, 0.3, 0.3, 0.5, 1.3, 3, 5, 11, 18, 88],
    16: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3, 0.5, 1, 1.5, 3, 5, 10, 41, 110],
  },
  high: {
    8: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29],
    9: [43, 7, 2, 0.6, 0.2, 0.2, 0.6, 2, 7, 43],
    10: [76, 10, 3, 0.9, 0.3, 0.2, 0.3, 0.9, 3, 10, 76],
    11: [120, 14, 5.2, 1.4, 0.4, 0.2, 0.2, 0.4, 1.4, 5.2, 14, 120],
    12: [170, 24, 8.1, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8.1, 24, 170],
    13: [260, 37, 11, 4, 1, 0.2, 0.2, 0.2, 0.2, 1, 4, 11, 37, 260],
    14: [420, 56, 18, 5, 1.9, 0.3, 0.2, 0.2, 0.2, 0.3, 1.9, 5, 18, 56, 420],
    15: [620, 83, 27, 8, 3, 0.5, 0.2, 0.2, 0.2, 0.2, 0.5, 3, 8, 27, 83, 620],
    16: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000],
  },
};

// The value up to 10^12 modulo 10^6, then the first bucket whose cumulative bound is not below it.
export const NUMBERS = 1_000_000;
export const bucketOf = (rows, number) => {
  const row = PROBABILITIES[rows];
  let k = 0;
  while (number > row[k]) k += 1;
  return k;
};
export function result(serverSeed, clientSeed, nonce, { risk, rows }) {
  const hex = digestHex(serverSeed, clientSeed, nonce);
  const { value, step } = uniform40(hex);
  const number = value === null ? NUMBERS - 1 : value % NUMBERS;
  const bucket = bucketOf(rows, number);
  return { hex, step, number, bucket, multiplier: TABLES[risk][rows][bucket] };
}

// The payout in units of 0.000001 is the stake times the multiplier, in double precision, rounded up: 0.10 at 1.1× is
// 110000.00000000001 units and was paid as 110,001 (bets 1 and 5 of the session).
export const payoutUnits = (betInUnit, multiplier) => Math.ceil(betInUnit * multiplier);

// Exact chance of every bucket. Number 0 comes from 1,000,001 of the 10^12 + 1 accepted values, every other number
// from 1,000,000.
const TOTAL = 10 ** 12 + 1;
export function bucketChances(rows) {
  const row = PROBABILITIES[rows];
  return row.map((bound, k) => {
    const from = k === 0 ? 0 : row[k - 1] + 1;
    const to = Math.min(bound, NUMBERS - 1);
    const numbers = Math.max(0, to - from + 1);
    return (numbers * 1_000_000 + (from === 0 ? 1 : 0)) / TOTAL;
  });
}
export function enumerate(risk, rows) {
  const chances = bucketChances(rows);
  const table = TABLES[risk][rows];
  const rtp = chances.reduce((sum, p, k) => sum + p * table[k], 0);
  // The chances of a fair board: binomial(rows, k) / 2^rows.
  let c = 1;
  const binomial = [];
  for (let k = 0; k <= rows; k++) {
    binomial.push(c / 2 ** rows);
    c = (c * (rows - k)) / (k + 1);
  }
  return { risk, rows, chances, binomial, rtp, rtpBinomial: binomial.reduce((sum, p, k) => sum + p * table[k], 0), maxMultiplier: Math.max(...table) };
}
