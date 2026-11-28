// Rainbet Tower.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "Tower", "Current Logic".
import { gameStream, unbiasedInt } from "./core.mjs";

// fairValueProduces "lose-index": the drawn tile is the losing one; "win-index": the drawn tile is the only safe one.
export const difficulties = {
  easy: { tileCount: 4, fairValueProduces: "lose-index" },
  medium: { tileCount: 3, fairValueProduces: "lose-index" },
  hard: { tileCount: 2, fairValueProduces: "win-index" },
  expert: { tileCount: 3, fairValueProduces: "win-index" },
  master: { tileCount: 4, fairValueProduces: "win-index" },
};

// HMAC-SHA256 stream with message "clientSeed:nonce:round:tower", one fresh stream per round. The first accepted
// unbiased integer below tileCount is the drawn tile. Returns the drawn index.
export function drawnTile(serverSeed, clientSeed, nonce, difficulty, round) {
  const { tileCount } = difficulties[difficulty];
  return unbiasedInt(gameStream(serverSeed, clientSeed, `${nonce}:${round}`, "tower"), tileCount);
}

// One row: array of booleans per tile, true = safe tile.
export function tower(serverSeed, clientSeed, nonce, difficulty, round) {
  const { tileCount, fairValueProduces } = difficulties[difficulty];
  const drawn = drawnTile(serverSeed, clientSeed, nonce, difficulty, round);
  return Array.from({ length: tileCount }, (_, i) => (fairValueProduces === "win-index" ? i === drawn : i !== drawn));
}

// Probability that a given row is survived when picking any one tile (rows are independent).
export const safeProbability = (difficulty) => {
  const { tileCount, fairValueProduces } = difficulties[difficulty];
  return fairValueProduces === "win-index" ? [1, tileCount] : [tileCount - 1, tileCount];
};
