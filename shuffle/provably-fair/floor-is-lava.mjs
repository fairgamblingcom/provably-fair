// Shuffle Floor is Lava.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Game Events", section "Floor is Lava".
// Reference cases: shuffle/audits/floor-is-lava/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

export const TILES = 49; // a board of 7 × 7 tiles, numbered 0 to 48 row by row
export const LEVELS = 3;
export const RETURN = 0.98;
// Per difficulty: how many tiles fall in a round, how many rounds a level has and how many tiles survive the level.
export const DIFFICULTIES = {
  easy: { drops: 7, rounds: 6, surviving: 7 },
  medium: { drops: 11, rounds: 4, surviving: 5 },
  hard: { drops: 23, rounds: 2, surviving: 3 },
  toxic: { drops: 48, rounds: 1, surviving: 1 },
};

// The boards of the three levels: 147 floats draw the numbers 0 to 146 without replacement, value = floor(float ×
// numbers left) picks among the numbers not drawn yet, counted from the lowest. A number n belongs to level
// floor(n / 49) and is the tile n mod 49. The order in which a level's tiles are drawn is the order in which they fall.
// The documentation says that the numbers are drawn without replacement and not how. This way reproduces every
// round of the session.
export function result(serverSeed, clientSeed, nonce) {
  const draws = floats(serverSeed, clientSeed, nonce, TILES * LEVELS);
  const left = Array.from({ length: TILES * LEVELS }, (_, i) => i);
  const raw = draws.map((float, i) => left.splice(Math.floor(float * (TILES * LEVELS - i)), 1)[0]);
  const boards = Array.from({ length: LEVELS }, () => []);
  for (const value of raw) boards[Math.floor(value / TILES)].push(value % TILES);
  return { raw, boards };
}

// The tiles that fall in a round of a level, and the tiles that survive the level.
export const dropped = (board, { difficulty }, round) => board.slice(round * DIFFICULTIES[difficulty].drops, (round + 1) * DIFFICULTIES[difficulty].drops);
export const survivors = (board, { difficulty }) => board.slice(-DIFFICULTIES[difficulty].surviving);

// The multiplier after `levels` cleared levels and `rounds` survived rounds of the level after them, as an exact
// fraction: 0.98 × 49^(levels + 1) / (tiles left on the board × surviving^levels). It is 0.98 divided by the chance
// of having come that far.
export function multiplierFraction({ difficulty }, levels, rounds) {
  const { drops, surviving } = DIFFICULTIES[difficulty];
  return [98n * BigInt(TILES) ** BigInt(levels + 1), 100n * BigInt(TILES - drops * rounds) * BigInt(surviving) ** BigInt(levels)];
}
export const multiplier = (settings, levels, rounds) => {
  const [numerator, denominator] = multiplierFraction(settings, levels, rounds);
  return Number(numerator) / Number(denominator);
};

// The outcome of a round of the game: `picks` holds the tile picked in every round played. A level is cleared after
// its last round, and the next pick is on the next level's board.
export function play(boards, settings, picks) {
  const { rounds } = DIFFICULTIES[settings.difficulty];
  const steps = [];
  for (let i = 0; i < picks.length; i++) {
    const level = Math.floor(i / rounds);
    const round = i % rounds;
    const fell = dropped(boards[level], settings, round);
    const lost = fell.includes(picks[i]);
    const cleared = !lost && round === rounds - 1;
    steps.push({ level, round, tile: picks[i], dropped: fell, lost, cleared, multiplier: lost ? [0n, 1n] : cleared ? multiplierFraction(settings, level + 1, 0) : multiplierFraction(settings, level, round + 1) });
    if (lost) return { lost: true, steps };
  }
  return { lost: false, steps };
}

// Chance, multiplier and RTP of every point a player can cash out at.
export function enumerate({ difficulty }) {
  const { rounds, drops, surviving } = DIFFICULTIES[difficulty];
  const points = [];
  for (let level = 0; level < LEVELS; level++) {
    for (let round = 1; round <= rounds; round++) {
      const m = round === rounds ? multiplier({ difficulty }, level + 1, 0) : multiplier({ difficulty }, level, round);
      points.push({ difficulty, level: level + 1, round, tilesLeft: round === rounds ? surviving : TILES - drops * round, chance: RETURN / m, multiplier: m, rtp: RETURN });
    }
  }
  return points;
}
