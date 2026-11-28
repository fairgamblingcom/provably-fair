// Shuffle Keno.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Game Events", section "Keno".
// Reference cases: shuffle/audits/keno/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

// The board has the numbers 1 to 40. The player picks 1 to 10 of them, the game draws 10.
export const SQUARES = 40;
export const DRAWS = 10;
export const RISKS = ["classic", "low", "medium", "high"];

// The multiplier by number of hits, for every risk and every number of picks, as the game shows them. Shuffle's
// documentation does not give these tables. Every table is on a screenshot:
// shuffle/audits/keno/03-game-logic/04b-table-*.png, and 02-lowest.png (low 1), 03-highest.png (high 10) and
// 04-odd.png (medium 7).
export const PAYOUTS = {
  classic: {
    1: [0, 3.96],
    2: [0, 1.9, 4.5],
    3: [0, 1, 3.1, 10.4],
    4: [0, 0.8, 1.8, 5, 22.5],
    5: [0, 0.25, 1.4, 4.1, 16.5, 36],
    6: [0, 0, 1, 3.68, 7, 16.5, 40],
    7: [0, 0, 0.47, 3, 4.5, 14, 31, 60],
    8: [0, 0, 0, 2.2, 4, 13, 22, 55, 70],
    9: [0, 0, 0, 1.55, 3, 8, 15, 44, 60, 85],
    10: [0, 0, 0, 1.4, 2.25, 4.5, 8, 17, 50, 80, 100],
  },
  low: {
    1: [0.7, 1.85],
    2: [0, 2, 3.8],
    3: [0, 1.1, 1.38, 26],
    4: [0, 0, 2.2, 7.9, 90],
    5: [0, 0, 1.5, 4.2, 13, 300],
    6: [0, 0, 1.1, 2, 6.2, 100, 700],
    7: [0, 0, 1.1, 1.6, 3.5, 15, 225, 700],
    8: [0, 0, 1.1, 1.5, 2, 5.5, 39, 100, 800],
    9: [0, 0, 1.1, 1.3, 1.7, 2.5, 7.5, 50, 250, 1000],
    10: [0, 0, 1.1, 1.2, 1.3, 1.8, 3.5, 13, 50, 250, 1000],
  },
  medium: {
    1: [0.4, 2.75],
    2: [0, 1.8, 5.1],
    3: [0, 0, 2.8, 50],
    4: [0, 0, 1.7, 10, 100],
    5: [0, 0, 1.4, 4, 14, 390],
    6: [0, 0, 0, 3, 9, 180, 710],
    7: [0, 0, 0, 2, 7, 30, 400, 800],
    8: [0, 0, 0, 2, 4, 11, 67, 400, 900],
    9: [0, 0, 0, 2, 2.5, 5, 15, 100, 500, 1000],
    10: [0, 0, 0, 1.6, 2, 4, 7, 26, 100, 500, 1000],
  },
  high: {
    1: [0, 3.96],
    2: [0, 0, 17.1],
    3: [0, 0, 0, 81.5],
    4: [0, 0, 0, 10, 259],
    5: [0, 0, 0, 4.5, 48, 450],
    6: [0, 0, 0, 0, 11, 350, 710],
    7: [0, 0, 0, 0, 7, 90, 400, 800],
    8: [0, 0, 0, 0, 5, 20, 270, 600, 900],
    9: [0, 0, 0, 0, 4, 11, 56, 500, 800, 1000],
    10: [0, 0, 0, 0, 3.5, 8, 13, 63, 500, 800, 1000],
  },
};

// One float per drawn number. value = ceil(float × numbers left) counts through the numbers that are still on the
// board: value 1 is the lowest number not drawn yet. The loop is the one of Shuffle's documentation. The numbers come
// out in the order Shuffle reports them.
export function result(serverSeed, clientSeed, nonce) {
  const drawn = [];
  const draws = floats(serverSeed, clientSeed, nonce, DRAWS).map((float, index) => {
    const value = Math.ceil(float * (SQUARES - index));
    let number = value;
    for (let i = 0; i <= number; i++) if (drawn.includes(i)) number += 1;
    drawn.push(number);
    return { float, numbersLeft: SQUARES - index, value, number };
  });
  return { draws, drawn };
}

export const hits = (drawn, picks) => picks.filter((number) => drawn.includes(number)).length;
export const multiplier = ({ risk, picks }, hitCount) => PAYOUTS[risk][picks][hitCount];

const choose = (n, k) => {
  let value = 1n;
  for (let i = 0n; i < BigInt(k); i++) value = (value * (BigInt(n) - i)) / (i + 1n);
  return value;
};

// How far the chance of any outcome can lie from the chance with perfectly even draws, as a share of that chance.
// With n numbers left a value is produced by floor(2^32 / n) or one more of the 2^32 floats, so its chance differs
// from 1/n by less than n / 2^32 of itself. Over the 10 draws the shares multiply.
export const MAX_RELATIVE_DEVIATION = (() => {
  let factor = 1;
  for (let n = SQUARES; n > SQUARES - DRAWS; n--) factor *= 1 + n / 2 ** 32;
  return factor - 1;
})();

// Chance of every number of hits and the RTP of one setting { risk, picks }, where picks is how many numbers the
// player picked. The chances are those of perfectly even draws: C(picks, h) × C(40 − picks, 10 − h) / C(40, 10).
// The true chances depend very slightly on which numbers are picked and lie within MAX_RELATIVE_DEVIATION of these.
export function enumerate({ risk, picks }) {
  const table = PAYOUTS[risk][picks];
  const all = choose(SQUARES, DRAWS);
  let hundredths = 0n;
  const byHits = table.map((pays, h) => {
    const ways = choose(picks, h) * choose(SQUARES - picks, DRAWS - h);
    hundredths += ways * BigInt(Math.round(pays * 100));
    return { hits: h, multiplier: pays, chance: Number(ways) / Number(all) };
  });
  const rtp = Number(hundredths) / (100 * Number(all));
  return { risk, picks, byHits, maxMultiplier: Math.max(...table), rtp, minRtp: rtp * (1 - MAX_RELATIVE_DEVIATION), maxRtp: rtp * (1 + MAX_RELATIVE_DEVIATION) };
}
