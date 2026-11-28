// Stake Mines.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Mines" and "Shuffle of Game Events".
// Reference cases: stake/audits/mines/02-rng/reference-cases.json.
import { byteStream, bytesToFloat, inputsPerIndex } from "./core.mjs";

export { inputsPerIndex };

// The board has 25 tiles, numbered 0 to 24 from left to right, top to bottom.
export const TILES = 25;
// The multiplier before any tile is opened. Every safe tile multiplies it by tiles left / safe tiles left.
export const RETURN = 0.99;

// One float per mine: index = floor(float × tiles left), then that tile leaves the pool. The mines come out in the
// order Stake reports them. 24 mines need 96 bytes, so the stream runs over rounds 0 to 2.
export function result(serverSeed, clientSeed, nonce, { mines }) {
  const stream = byteStream(serverSeed, clientSeed, nonce);
  const pool = [...Array(TILES).keys()];
  const draws = [];
  for (let j = 0; j < mines; j++) {
    const bytes = [stream.next().value, stream.next().value, stream.next().value, stream.next().value];
    const float = bytesToFloat(bytes);
    const tilesLeft = pool.length;
    const index = Math.floor(float * tilesLeft);
    draws.push({ bytes, float, tilesLeft, index, tile: pool.splice(index, 1)[0] });
  }
  const messages = Array.from({ length: Math.ceil((mines * 4) / 32) }, (_, round) => `${clientSeed}:${nonce}:${round}`);
  return { messages, draws, mines: draws.map((d) => d.tile) };
}

// A round is won when none of the opened tiles is a mine. The round ends at the first mine.
export const wins = (mines, picks) => picks.every((tile) => !mines.includes(tile));

// Stake's multiplier after `tiles` safe tiles with `mines` mines: 0.99 × C(25, tiles) / C(25 − mines, tiles).
// Computed step by step in this order, the result is equal bit for bit to the value in Stake's replies
// (207 different multipliers seen in the live bets). Stake pays the bet amount times this value, not rounded.
export function multiplier({ mines, tiles }) {
  let value = RETURN;
  for (let i = 0; i < tiles; i++) value *= (TILES - i) / (TILES - mines - i);
  return value;
}

const INPUTS = 2n ** 32n;

const toNumber = (numerator, denominator) => Number((numerator * 10n ** 30n) / denominator) / 1e30;
const choose = (n, k) => {
  let value = 1n;
  for (let i = 0n; i < BigInt(k); i++) value = (value * (BigInt(n) - i)) / (i + 1n);
  return value;
};

// Exact chance that one given tile is a mine, for every tile. The state is the tile's position in the pool.
export function mineChanceByTile(mines) {
  return Array.from({ length: TILES }, (_, tile) => {
    let safe = new Map([[tile, 1n]]);
    let scale = 1n;
    for (let j = 0; j < mines; j++) {
      const counts = inputsPerIndex(TILES - j);
      const next = new Map();
      for (const [position, weight] of safe) {
        counts.forEach((count, index) => {
          if (index === position) return;
          const moved = index < position ? position - 1 : position;
          next.set(moved, (next.get(moved) ?? 0n) + weight * count);
        });
      }
      safe = next;
      scale *= INPUTS;
    }
    let stillSafe = 0n;
    for (const weight of safe.values()) stillSafe += weight;
    return toNumber(scale - stillSafe, scale);
  });
}

// Win chance and RTP of one setting { mines, tiles }: open `tiles` tiles, then cash out.
// The chance depends very slightly on which tiles are opened, because the indexes are not perfectly even. The lowest
// and the highest chance are exact bounds: at every draw the opened tiles sit on the indexes with the most floats
// (lowest) or with the fewest (highest). Every possible choice of tiles lies between the two.
export function enumerate({ mines, tiles }) {
  let lowest = 1n;
  let highest = 1n;
  let scale = 1n;
  for (let j = 0; j < mines; j++) {
    const counts = inputsPerIndex(TILES - j).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const fewest = counts.slice(0, tiles).reduce((a, b) => a + b, 0n);
    const most = counts.slice(-tiles).reduce((a, b) => a + b, 0n);
    lowest *= INPUTS - most;
    highest *= INPUTS - fewest;
    scale *= INPUTS;
  }
  const pays = multiplier({ mines, tiles });
  const minChance = toNumber(lowest, scale);
  const maxChance = toNumber(highest, scale);
  return {
    mines,
    tiles,
    statedChance: toNumber(choose(TILES - mines, tiles), choose(TILES, tiles)),
    minChance,
    maxChance,
    multiplier: pays,
    minRtp: minChance * pays,
    maxRtp: maxChance * pays,
  };
}
