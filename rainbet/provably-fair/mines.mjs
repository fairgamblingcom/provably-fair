// Rainbet Mines.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "Mines", "Current Logic".
// Reference cases: rainbet/audits/mines/02-rng/reference-cases.json.
import { gameStream, unbiasedInt } from "./core.mjs";

// HMAC-SHA512 stream. A partial Fisher-Yates shuffle from the end of the tiles 0..tiles−1 places the mines: for i from
// tiles − 1 down to tiles − mines, an unbiased j from 0 to i is drawn and positions i and j are swapped. The mines are
// the last positions. Returns the mine tiles sorted.
export function mines(serverSeed, clientSeed, nonce, tiles, count) {
  const board = Array.from({ length: tiles }, (_, i) => i);
  const stream = gameStream(serverSeed, clientSeed, nonce, "mines", "sha512");
  for (let i = tiles - 1; i >= tiles - count; i--) {
    const j = unbiasedInt(stream, i + 1);
    [board[i], board[j]] = [board[j], board[i]];
  }
  return board.slice(tiles - count).sort((a, b) => a - b);
}
