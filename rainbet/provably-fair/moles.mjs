// Rainbet Moles.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "Moles", "Current Logic".
import { uint32Stream, unbiasedInt } from "./core.mjs";

export const HOLES = 7;

// HMAC-SHA256 stream, message "clientSeed:nonce:round:moles". Partial Fisher-Yates over the holes 0..6: for i from 6
// down to 7 − moleCount, an unbiased j from 0 to i is drawn and i and j are swapped; the mole holes are the last
// moleCount positions, returned in that order (not sorted).
export function moleHoles(serverSeed, clientSeed, nonce, round, moleCount) {
  const holes = Array.from({ length: HOLES }, (_, i) => i);
  const stream = uint32Stream(serverSeed, `${clientSeed}:${nonce}:${round}:moles`);
  for (let i = HOLES - 1; i >= HOLES - moleCount; i--) {
    const j = unbiasedInt(stream, i + 1);
    [holes[i], holes[j]] = [holes[j], holes[i]];
  }
  return holes.slice(HOLES - moleCount);
}

export function molesRound(serverSeed, clientSeed, nonce, round, moleCount, selectedHoleIndex) {
  const moleIndexes = moleHoles(serverSeed, clientSeed, nonce, round, moleCount);
  return { moleIndexes, selectedHoleIndex, playerRoundWin: moleIndexes.includes(selectedHoleIndex) };
}
