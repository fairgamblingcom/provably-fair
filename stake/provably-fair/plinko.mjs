// Stake Plinko.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Plinko".
// Reference cases: stake/audits/plinko/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

export const RISKS = ["low", "medium", "high", "expert"];
export const ROWS = [8, 9, 10, 11, 12, 13, 14, 15, 16];

// The multiplier of every bin, from the leftmost to the rightmost, as the game shows them. Stake's documentation
// does not give these tables. Every table is on a screenshot: stake/audits/plinko/03-game-logic/04b-table-*.png.
export const PAYOUTS = {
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
  expert: {
    8: [50, 4.6, 1.1, 0.1, 0.1, 0.1, 1.1, 4.6, 50],
    9: [100, 7.8, 1.5, 0.2, 0.1, 0.1, 0.2, 1.5, 7.8, 100],
    10: [201, 11, 2, 0.6, 0.1, 0.1, 0.1, 0.6, 2, 11, 201],
    11: [324, 16, 4, 1.1, 0.2, 0.1, 0.1, 0.2, 1.1, 4, 16, 324],
    12: [619, 30, 6, 1.5, 0.4, 0.1, 0.1, 0.1, 0.4, 1.5, 6, 30, 619],
    13: [1012, 52, 10, 3, 0.6, 0.1, 0.1, 0.1, 0.1, 0.6, 3, 10, 52, 1012],
    14: [2369, 80, 16, 3, 1.2, 0.2, 0.1, 0.1, 0.1, 0.2, 1.2, 3, 16, 80, 2369],
    15: [5000, 125, 23, 6, 1.8, 0.2, 0.1, 0.1, 0.1, 0.1, 0.2, 1.8, 6, 23, 125, 5000],
    16: [10000, 216, 26, 7, 2.5, 1.1, 0.1, 0.1, 0.1, 0.1, 0.1, 1.1, 2.5, 7, 26, 216, 10000],
  },
};

// One float per row: direction = floor(float × 2), 0 is left and 1 is right. The ball ends in the bin whose number
// is the count of steps to the right, so bin 0 is the leftmost.
export function result(serverSeed, clientSeed, nonce, { rows }) {
  const draws = floats(serverSeed, clientSeed, nonce, rows);
  const path = draws.map((f) => Math.floor(f * 2));
  return { floats: draws, path, bin: path.reduce((sum, step) => sum + step, 0) };
}

export const multiplier = ({ risk, rows }, bin) => PAYOUTS[risk][rows][bin];

const choose = (n, k) => {
  let value = 1n;
  for (let i = 0n; i < BigInt(k); i++) value = (value * (BigInt(n) - i)) / (i + 1n);
  return value;
};

// Exact chance of every bin and exact RTP of one setting. A float is below 0.5 for exactly half of its 2^32 values,
// so every path has the chance 1 / 2^rows and bin k is reached by C(rows, k) of the 2^rows paths. The multipliers
// have one decimal at most, so the RTP is summed in whole tenths.
export function enumerate({ risk, rows }) {
  const table = PAYOUTS[risk][rows];
  const paths = 2n ** BigInt(rows);
  let tenths = 0n;
  const bins = table.map((pays, bin) => {
    const ways = choose(rows, bin);
    tenths += ways * BigInt(Math.round(pays * 10));
    return { bin, multiplier: pays, paths: Number(ways), chance: Number(ways) / Number(paths) };
  });
  return { risk, rows, paths: Number(paths), bins, minMultiplier: Math.min(...table), maxMultiplier: Math.max(...table), rtp: Number(tenths) / (10 * Number(paths)) };
}
