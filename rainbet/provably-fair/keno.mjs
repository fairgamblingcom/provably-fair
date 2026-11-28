// Rainbet Keno.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "Keno", "Current Logic".
// Reference cases: rainbet/audits/keno/02-rng/reference-cases.json.
import { gameStream, unbiasedInt } from "./core.mjs";

export const BOARD = { classic: 40, low: 40, medium: 40, high: 40, extreme: 56 };
export const DRAWN = 10;

// The stream is HMAC-SHA512. A partial Fisher-Yates shuffle from the end of the board 1..N: for i = N−1 down to N−10 swap position i with an
// unbiased position j from 0 to i. The drawn numbers are the last 10 positions, in board order of those positions.
export function result(serverSeed, clientSeed, nonce, difficulty) {
  const n = BOARD[difficulty];
  const board = Array.from({ length: n }, (_, i) => i + 1);
  const stream = gameStream(serverSeed, clientSeed, nonce, "keno", "sha512");
  for (let i = n - 1; i >= n - DRAWN; i--) {
    const j = unbiasedInt(stream, i + 1);
    [board[i], board[j]] = [board[j], board[i]];
  }
  return board.slice(n - DRAWN);
}
export const hits = (drawn, picked) => picked.filter((x) => drawn.includes(x)).length;
