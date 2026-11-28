// The Fisher-Yates shuffle that Duel's Mines and Keno use, as in their verifier code.
// Specification: duel/docs/provably-fair-2026-11-24.md, sections "Mines" and "Keno".
import { MAX_UINT32, hmacHex } from "./core.mjs";

// From the last position down to 1, position i is swapped with j = value mod (i + 1). The value comes from
// HMAC(serverSeed, "clientSeed:nonce:cursor") with cursor = size − 1 − i, read in steps of 8 hex characters; a value
// at or above the largest multiple of i + 1 that fits is skipped, and when all eight are skipped the cursor goes up by
// one. The first `count` positions after the shuffle are the result, sorted.
export function shuffled(serverSeed, clientSeed, nonce, size) {
  const positions = Array.from({ length: size }, (_, i) => i);
  for (let i = size - 1; i > 0; i--) {
    const range = i + 1;
    const maxFair = MAX_UINT32 - (MAX_UINT32 % range);
    let cursor = size - 1 - i;
    for (;;) {
      const hex = hmacHex(serverSeed, `${clientSeed}:${nonce}:${cursor}`);
      let found = false;
      for (let off = 0; off + 8 <= hex.length; off += 8) {
        const value = parseInt(hex.slice(off, off + 8), 16);
        if (value < maxFair) {
          const j = value % range;
          [positions[i], positions[j]] = [positions[j], positions[i]];
          found = true;
          break;
        }
      }
      if (found) break;
      cursor += 1;
    }
  }
  return positions;
}
export const pick = (serverSeed, clientSeed, nonce, size, count) => shuffled(serverSeed, clientSeed, nonce, size).slice(0, count).sort((a, b) => a - b);
