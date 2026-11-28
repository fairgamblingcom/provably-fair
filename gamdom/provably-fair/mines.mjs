// Gamdom Mines.
// Specification: gamdom/docs/provably-fair-2026-11-24.md, "Sample Code", section "Mines".
// Reference cases: gamdom/audits/mines/02-rng/reference-cases.json.
import { digestHex, floats16 } from "./core.mjs";

export const FIELD = 25;
export const RETURN = 0.99;

// createMines: one 16-bit float per mine from the start of the hex. Each picks one of the positions not taken yet,
// floor(float × remaining), and the picked position is swapped to the end of the list. Positions run from 0 to 24;
// the game numbers its tiles 1 to 25.
export function result(serverSeed, clientSeed, nonce, minesCount) {
  const hex = digestHex(serverSeed, clientSeed, nonce);
  const floats = floats16(hex, Math.min(FIELD - 1, minesCount));
  const positions = Array.from({ length: FIELD }, (_, i) => i);
  const mines = [];
  for (let i = 0; i < minesCount; i++) {
    const remaining = FIELD - i;
    const index = Math.floor(floats[i] * remaining);
    const picked = positions[index];
    positions[index] = positions[remaining - 1];
    positions[remaining - 1] = picked;
    mines.push(picked);
  }
  return { hex, mines };
}

// calculateMultiplier: (25 / gems) × (24 / (gems − 1)) × … over the picks, times 0.99, rounded to four decimals.
export function multiplier(minesCount, picks) {
  const gems = FIELD - minesCount;
  let m = 1;
  for (let i = 0; i < picks; i++) m *= (FIELD - i) / (gems - i);
  return Number((m * (1 - 0.01)).toFixed(4));
}

// The payout goes through Gamdom's coins, 1,500 to the US dollar: the stake in coins times the multiplier, cut to
// whole coins, then back to units of 0.000001 and rounded. 0.01 is 15 coins; 1.125× is 16.875 coins, paid as 16 coins
// = 0.010667 (round 1 of the session).
export const COINS_PER_USD = 1500;
export function payoutUnits(betInUnit, m) {
  const betCoins = Math.round((betInUnit * COINS_PER_USD) / 1_000_000);
  const winCoins = Math.floor(betCoins * m);
  return { betCoins, winCoins, winInUnit: Math.round((winCoins * betInUnit) / betCoins) };
}

// Chance that `picks` given tiles are all safe if every set of mines were equally likely.
export function fairChance(minesCount, picks) {
  let p = 1;
  for (let i = 0; i < picks; i++) p *= (FIELD - minesCount - i) / (FIELD - i);
  return p;
}

// Exact chance of each position to be the first mine: floor(v / 65536 × 25) over the 65,536 values of 16 bits.
export function firstMineCounts() {
  const counts = new Array(FIELD).fill(0);
  for (let v = 0; v < 65536; v++) counts[Math.floor((v / 65536) * FIELD)] += 1;
  return counts;
}
