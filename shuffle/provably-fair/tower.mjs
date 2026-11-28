// Shuffle Tower.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Game Events", section "Tower".
// Reference cases: shuffle/audits/tower/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

export const ROWS = 9;
// Per difficulty: the number of tiles in a row and how many of them are safe.
export const DIFFICULTIES = {
  easy: { columns: 4, safe: 3 },
  medium: { columns: 3, safe: 2 },
  hard: { columns: 2, safe: 1 },
  expert: { columns: 3, safe: 1 },
  master: { columns: 4, safe: 1 },
};

// One float per safe tile, row after row from the bottom: position = floor(float × tiles left in the row), and that
// tile leaves the row. All nine rows are fixed when the bet is placed.
export function result(serverSeed, clientSeed, nonce, { difficulty }) {
  const { columns, safe } = DIFFICULTIES[difficulty];
  const draws = floats(serverSeed, clientSeed, nonce, ROWS * safe);
  const rows = Array.from({ length: ROWS }, (_, row) => {
    const left = Array.from({ length: columns }, (_, i) => i);
    const picked = [];
    for (let j = 0; j < safe; j++) picked.push(left.splice(Math.floor(draws[row * safe + j] * (columns - j)), 1)[0]);
    return picked;
  });
  return { floats: draws, rows, safeTiles: rows.map((r) => [...r].sort((a, b) => a - b)) };
}

// The multiplier after `rows` passed rows as an exact fraction: 0.98 divided by the chance of that many safe picks in
// a row, 98/100 × (columns / safe)^rows. The game shows it with two decimals, cut off, and pays on the full value.
export const RETURN = 0.98;
export function multiplierFraction({ difficulty }, rows) {
  const { columns, safe } = DIFFICULTIES[difficulty];
  return [98n * BigInt(columns) ** BigInt(rows), 100n * BigInt(safe) ** BigInt(rows)];
}
export const multiplier = (settings, rows) => {
  const [numerator, denominator] = multiplierFraction(settings, rows);
  return Number(numerator) / Number(denominator);
};

// The outcome of a round in which the player picks the tile `picks[i]` in row i and then cashes out. The round is
// lost at the first poison apple.
export function play(safeTiles, picks) {
  let passed = 0;
  for (const column of picks) {
    if (!safeTiles[passed].includes(column)) return { lost: true, rows: passed };
    passed += 1;
  }
  return { lost: false, rows: passed };
}

// Chance and RTP of one plan { difficulty, rows }: pass `rows` rows, then cash out. A row with c tiles and s safe ones
// is passed with a chance of s / c when the draw is even.
export function enumerate({ difficulty, rows }) {
  const { columns, safe } = DIFFICULTIES[difficulty];
  return { difficulty, rows, chance: (safe / columns) ** rows, multiplier: multiplier({ difficulty }, rows), rtp: RETURN };
}
