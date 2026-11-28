// Stake Snakes.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Snakes".
// Reference cases: stake/audits/snakes/02-rng/reference-cases.json.
import { floats, inputsPerIndex } from "./core.mjs";

export const DIFFICULTIES = ["easy", "medium", "hard", "expert", "master"];
// A game has up to five rolls of two dice. The player may cash out after every roll that did not hit a snake.
export const ROLLS = 5;
export const SIDES = 6;

// The board has a start tile and eleven tiles, one for every sum of two dice from 2 to 12, clockwise from the start.
// Each list gives the multiplier of the sums 2 to 12, a snake is 0. Stake's documentation does not give these values.
// They are read from the game and from Stake's calculation page: stake/audits/snakes/04-rtp-payouts/payouts.json
// names a screenshot for every board.
// The board of the first roll and the board of the later rolls differ in one pair of tiles: the lowest multiplier is
// smaller on the first roll.
export const FIRST_ROLL = {
  easy: [2, 1.3, 1.2, 1.1, 1.01, 0, 1.01, 1.1, 1.2, 1.3, 2],
  medium: [4, 2.5, 1.4, 1.11, 0, 0, 0, 1.11, 1.4, 2.5, 4],
  hard: [7.5, 3, 1.38, 0, 0, 0, 0, 0, 1.38, 3, 7.5],
  expert: [10, 3.82, 0, 0, 0, 0, 0, 0, 0, 3.82, 10],
  master: [17.64, 0, 0, 0, 0, 0, 0, 0, 0, 0, 17.64],
};
export const LATER_ROLLS = {
  easy: [2, 1.3, 1.2, 1.1, 1.08, 0, 1.08, 1.1, 1.2, 1.3, 2],
  medium: [4, 2.5, 1.4, 1.2, 0, 0, 0, 1.2, 1.4, 2.5, 4],
  hard: [7.5, 3, 1.5, 0, 0, 0, 0, 0, 1.5, 3, 7.5],
  expert: [10, 4, 0, 0, 0, 0, 0, 0, 0, 4, 10],
  master: [18, 0, 0, 0, 0, 0, 0, 0, 0, 0, 18],
};

export const board = (difficulty, roll) => (roll === 0 ? FIRST_ROLL : LATER_ROLLS)[difficulty];

// One float per die: die = floor(float × 6) + 1. Ten floats make five rolls of two dice, 40 bytes, so the stream runs
// over rounds 0 and 1. All five rolls are fixed when the bet is placed, also the ones that are never played.
export function result(serverSeed, clientSeed, nonce, { difficulty }) {
  const draws = floats(serverSeed, clientSeed, nonce, ROLLS * 2);
  const dice = draws.map((f) => Math.floor(f * SIDES) + 1);
  const rolls = Array.from({ length: ROLLS }, (_, i) => {
    const pair = [dice[2 * i], dice[2 * i + 1]];
    const sum = pair[0] + pair[1];
    return { dice: pair, sum, multiplier: board(difficulty, i)[sum - 2] };
  });
  return { floats: draws, dice, rolls };
}

// The outcome of a game in which the player rolls `played` times and then cashes out. The game is lost at the first
// snake. Otherwise the multiplier is the product of the multipliers of the played rolls, and Stake pays the bet
// amount times this product, not rounded to the two decimals the game displays.
export function play(rolls, played) {
  let multiplier = 1;
  for (let i = 0; i < played; i++) {
    if (rolls[i].multiplier === 0) return { lost: true, endedAtRoll: i + 1, multiplier: 0 };
    multiplier *= rolls[i].multiplier;
  }
  return { lost: false, endedAtRoll: played, multiplier };
}

const INPUTS = 2n ** 32n;
const toNumber = (numerator, denominator) => Number((numerator * 10n ** 30n) / denominator) / 1e30;

// How many of the 2^64 pairs of floats give each sum from 2 to 12. 2^32 is not a multiple of 6, so four faces of a
// die are produced by one float more than the other two.
export function inputsPerSum() {
  const faces = inputsPerIndex(SIDES);
  const sums = Array.from({ length: 11 }, () => 0n);
  for (let a = 0; a < SIDES; a++) for (let b = 0; b < SIDES; b++) sums[a + b] += faces[a] * faces[b];
  return sums;
}

// Exact chance and exact RTP of one plan { difficulty, rolls }: roll `rolls` times, then cash out. The rolls use
// different floats, so the expected product is the product of the expected multipliers. The multipliers have two
// decimals, so everything is summed in whole hundredths.
export function enumerate({ difficulty, rolls }) {
  const sums = inputsPerSum();
  const pairs = INPUTS * INPUTS;
  const hundredths = (list) => list.map((m) => BigInt(Math.round(m * 100)));
  const expected = (list) => hundredths(list).reduce((total, m, i) => total + m * sums[i], 0n);
  const safe = (list) => list.reduce((total, m, i) => total + (m > 0 ? sums[i] : 0n), 0n);
  let chance = 1n;
  let returned = 1n;
  let scale = 1n;
  let maxMultiplier = 1;
  for (let i = 0; i < rolls; i++) {
    const list = board(difficulty, i);
    chance *= safe(list);
    returned *= expected(list);
    scale *= pairs;
    maxMultiplier *= Math.max(...list);
  }
  const snakes = FIRST_ROLL[difficulty].filter((m) => m === 0).length;
  return {
    difficulty,
    rolls,
    snakes,
    chance: toNumber(chance, scale),
    maxMultiplier,
    rtpFirstRoll: toNumber(expected(FIRST_ROLL[difficulty]), pairs * 100n),
    rtpLaterRoll: toNumber(expected(LATER_ROLLS[difficulty]), pairs * 100n),
    rtp: toNumber(returned, scale * 100n ** BigInt(rolls)),
  };
}

export { inputsPerIndex };
