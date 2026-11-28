// Shuffle Roulette.
// Specification: Shuffle's help article "Provably Fair - Game Events", section "Roulette"
// (https://help.shuffle.com/en/articles/9286069-provably-fair-game-events, read 2026-11-20).
// Reference cases: shuffle/audits/roulette/02-rng/reference-cases.json.
import { bytesToFloat, hmacSha256 } from "./core.mjs";

// European wheel with a single zero: pockets 0 to 36.
export const POCKETS = 37;

// Shuffle's code calls generateFloats with cursor 0 and count 1: one float from the first four bytes of round 0.
export function result(serverSeed, clientSeed, nonce) {
  const message = `${clientSeed}:${nonce}:0`;
  const digest = hmacSha256(serverSeed, message);
  const bytes = [...digest.subarray(0, 4)];
  const float = bytesToFloat(bytes);
  return { message, digestHex: digest.toString("hex"), bytes, float, pocket: Math.floor(float * POCKETS) };
}

// Total return per unit staked on a winning bet, stake included. Shuffle's game page lists the odds as
// Straight Up 35:1, Split 17:1, Street 11:1, Corner 8:1, Six Line 5:1, Dozen 2:1, Column 2:1, Red/Black 1:1,
// Even/Odd 1:1, Low/High 1:1 (https://shuffle.com/games/originals/roulette, read 2026-11-20).
export const PAYOUT = {
  straight: 36,
  split: 18,
  street: 12,
  corner: 9,
  "six-line": 6,
  dozen: 3,
  column: 3,
  red: 2,
  black: 2,
  even: 2,
  odd: 2,
  low: 2,
  high: 2,
};

// Red pockets of the European layout. The other numbers from 1 to 36 are black, 0 is neither.
export const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];

// Every bet of the layout as { id, type, pockets }. The numbers 1 to 36 lie in 12 rows of three (1 2 3, 4 5 6, ...).
// Bets that combine 0 with its neighbours are not in the list on Shuffle's game page and are not counted here.
// Zero is covered by its straight bet only, so it loses every other bet.
export function layout() {
  const numbers = Array.from({ length: 36 }, (_, i) => i + 1);
  const bets = [];
  const add = (type, pockets, id = `${type}-${pockets.join("-")}`) => bets.push({ id, type, pockets });
  for (let n = 0; n <= 36; n++) add("straight", [n]);
  for (const n of numbers) if (n % 3 !== 0) add("split", [n, n + 1]);
  for (const n of numbers) if (n <= 33) add("split", [n, n + 3]);
  for (let n = 1; n <= 34; n += 3) add("street", [n, n + 1, n + 2]);
  for (const n of numbers) if (n % 3 !== 0 && n <= 32) add("corner", [n, n + 1, n + 3, n + 4]);
  for (let n = 1; n <= 31; n += 3) add("six-line", [n, n + 1, n + 2, n + 3, n + 4, n + 5]);
  for (let d = 0; d < 3; d++) add("dozen", numbers.slice(d * 12, d * 12 + 12), `dozen-${d + 1}`);
  for (let c = 1; c <= 3; c++) add("column", numbers.filter((n) => (n - 1) % 3 === c - 1), `column-${c}`);
  add("red", RED, "red");
  add("black", numbers.filter((n) => !RED.includes(n)), "black");
  add("even", numbers.filter((n) => n % 2 === 0), "even");
  add("odd", numbers.filter((n) => n % 2 === 1), "odd");
  add("low", numbers.slice(0, 18), "low");
  add("high", numbers.slice(18), "high");
  return bets;
}

// Settings are one bet { type, pockets }. A round with several bets pays each bet on its own.
export const wins = (pocket, { pockets }) => pockets.includes(pocket);
export const multiplier = ({ type }) => PAYOUT[type];

// How many of the 2^32 possible four-byte inputs produce each pocket. floor(k × 37 / 2^32) cannot spread 2^32 inputs
// evenly over 37 pockets, so some pockets get one input more than others.
const INPUTS = 2n ** 32n;
export function inputsPerPocket() {
  const counts = new Array(POCKETS);
  let previous = 0n;
  for (let o = 1; o <= POCKETS; o++) {
    const edge = (BigInt(o) * INPUTS + BigInt(POCKETS) - 1n) / BigInt(POCKETS);
    counts[o - 1] = Number(edge - previous);
    previous = edge;
  }
  return counts;
}

// Exact win chance and RTP of one bet, counted over all 2^32 inputs.
export function enumerate(bet, counts = inputsPerPocket()) {
  let winningInputs = 0;
  for (const pocket of bet.pockets) winningInputs += counts[pocket];
  const chance = winningInputs / Number(INPUTS);
  return {
    ...bet,
    winningPockets: bet.pockets.length,
    winningInputs,
    chance,
    multiplier: multiplier(bet),
    rtp: chance * multiplier(bet),
  };
}
