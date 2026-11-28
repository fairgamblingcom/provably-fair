// Stake Roulette.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Roulette Roll".
// Reference cases: stake/audits/roulette/02-rng/reference-cases.json.
import { floats, inputsPerIndex } from "./core.mjs";

// European wheel: pockets 0 to 36.
export const POCKETS = 37;
// The colours as the game paints its board. 0 is green.
export const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];

// One float: pocket = floor(float × 37).
export function result(serverSeed, clientSeed, nonce) {
  const [float] = floats(serverSeed, clientSeed, nonce, 1);
  return { float, pocket: Math.floor(float * POCKETS) };
}

// Every field of the betting board, under the name the game gives it, with the pockets it covers and what it pays
// including the stake. The three rows of the board are numbered from the top: row1 is 3, 6, … 36.
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
export const FIELDS = {
  ...Object.fromEntries(range(0, 36).map((n) => [`number${n}`, { pockets: [n], pays: 36 }])),
  range0112: { pockets: range(1, 12), pays: 3 },
  range1324: { pockets: range(13, 24), pays: 3 },
  range2536: { pockets: range(25, 36), pays: 3 },
  row1: { pockets: range(1, 36).filter((n) => n % 3 === 0), pays: 3 },
  row2: { pockets: range(1, 36).filter((n) => n % 3 === 2), pays: 3 },
  row3: { pockets: range(1, 36).filter((n) => n % 3 === 1), pays: 3 },
  range0118: { pockets: range(1, 18), pays: 2 },
  range1936: { pockets: range(19, 36), pays: 2 },
  parityEven: { pockets: range(1, 36).filter((n) => n % 2 === 0), pays: 2 },
  parityOdd: { pockets: range(1, 36).filter((n) => n % 2 === 1), pays: 2 },
  colorRed: { pockets: RED, pays: 2 },
  colorBlack: { pockets: range(1, 36).filter((n) => !RED.includes(n)), pays: 2 },
};

// The payout of a bet: for every chip, its amount times what its field pays if the pocket is one of the field's.
export const payout = (pocket, chips) => chips.reduce((sum, { field, amount }) => sum + (FIELDS[field].pockets.includes(pocket) ? amount * FIELDS[field].pays : 0), 0);

// Exact chance and RTP of one field, counted over all 2^32 floats. 2^32 is not a multiple of 37, so some pockets
// are reached by one float more than others.
export function enumerate(field) {
  const inputs = inputsPerIndex(POCKETS);
  const { pockets, pays } = FIELDS[field];
  const winning = pockets.reduce((sum, pocket) => sum + inputs[pocket], 0n);
  const chance = Number(winning) / 2 ** 32;
  return { field, pockets: pockets.length, pays, statedChance: pockets.length / POCKETS, chance, rtp: chance * pays };
}

export { inputsPerIndex };
