// Stake Dragon Tower.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Dragon Tower" and "Shuffle of Game Events".
// Reference cases: stake/audits/dragon-tower/02-rng/reference-cases.json.
import { floats, inputsPerIndex } from "./core.mjs";

// The tower has 9 levels. On every level `eggs` of the `tiles` tiles hide an egg, the other tiles end the round.
export const LEVELS = 9;
export const DIFFICULTIES = {
  easy: { eggs: 3, tiles: 4 },
  medium: { eggs: 2, tiles: 3 },
  hard: { eggs: 1, tiles: 2 },
  expert: { eggs: 1, tiles: 3 },
  master: { eggs: 1, tiles: 4 },
};

// One float per egg, level by level from the bottom: index = floor(float × tiles left), then that tile leaves the
// pool of the level. The tiles of a level are numbered from 0, left to right. The eggs of a level come out in the
// order Stake reports them.
export function result(serverSeed, clientSeed, nonce, { difficulty }) {
  const { eggs, tiles } = DIFFICULTIES[difficulty];
  const draws = floats(serverSeed, clientSeed, nonce, LEVELS * eggs);
  const levels = [];
  for (let level = 0; level < LEVELS; level++) {
    const pool = Array.from({ length: tiles }, (_, i) => i);
    levels.push(draws.slice(level * eggs, (level + 1) * eggs).map((float) => pool.splice(Math.floor(float * pool.length), 1)[0]));
  }
  return { floats: draws, levels };
}

// How many levels the picks pass. A pick is the tile chosen on a level, from the bottom level up. The round ends at
// the first tile without an egg.
export const levelsPassed = (levels, picks) => {
  const firstMiss = picks.findIndex((tile, level) => !levels[level].includes(tile));
  return firstMiss === -1 ? picks.length : firstMiss;
};

// The multiplier after `passed` levels: 0.98 × (tiles / eggs)^passed, rounded to two decimals, a half rounds up.
// The game shows this value during the round and pays the bet amount times it at the cash-out: 2.32× after three
// levels on easy, not 2.3230×. It is computed in whole hundredths so that a half is decided exactly.
export function multiplier({ difficulty }, passed) {
  const { eggs, tiles } = DIFFICULTIES[difficulty];
  const numerator = 98n * BigInt(tiles) ** BigInt(passed);
  const denominator = BigInt(eggs) ** BigInt(passed);
  return Number((2n * numerator + denominator) / (2n * denominator)) / 100;
}

// Exact chance and RTP of cashing out after `passed` levels. The chance depends very slightly on which tiles are
// picked, because 2^32 floats do not split evenly over 3 tiles. The lowest and the highest chance are exact bounds:
// on every level the pick is the tile that is an egg least often or most often.
export function enumerate({ difficulty }, passed) {
  const { eggs, tiles } = DIFFICULTIES[difficulty];
  // Exact chance, for every tile of a level, that it hides an egg. The state is the tile's position in the pool.
  const all = (2n ** 32n) ** BigInt(eggs);
  const eggWays = Array.from({ length: tiles }, (_, tile) => {
    let noEgg = new Map([[tile, 1n]]);
    for (let j = 0; j < eggs; j++) {
      const counts = inputsPerIndex(tiles - j);
      const next = new Map();
      for (const [position, weight] of noEgg) {
        counts.forEach((count, index) => {
          if (index === position) return;
          const moved = index < position ? position - 1 : position;
          next.set(moved, (next.get(moved) ?? 0n) + weight * count);
        });
      }
      noEgg = next;
    }
    let stillWithout = 0n;
    for (const weight of noEgg.values()) stillWithout += weight;
    return all - stillWithout;
  });
  const lowest = eggWays.reduce((a, b) => (a < b ? a : b));
  const highest = eggWays.reduce((a, b) => (a > b ? a : b));
  const toNumber = (numerator, denominator) => Number((numerator * 10n ** 30n) / denominator) / 1e30;
  const pays = multiplier({ difficulty }, passed);
  const minChance = toNumber(lowest ** BigInt(passed), all ** BigInt(passed));
  const maxChance = toNumber(highest ** BigInt(passed), all ** BigInt(passed));
  return { difficulty, passed, multiplier: pays, statedChance: (eggs / tiles) ** passed, minChance, maxChance, minRtp: minChance * pays, maxRtp: maxChance * pays };
}

export { inputsPerIndex };
