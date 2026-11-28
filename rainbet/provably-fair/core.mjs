// Shared primitives of every Rainbet Original on the current logic of Rainbet's game verifier.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, "Game Verifier", code of each game ("Current Logic").
import { createHash, createHmac } from "node:crypto";

export const UINT32 = 2 ** 32;

// The server seed is shown hashed before play and revealed when the seed pair is rotated.
export const sha256Hex = (text) => createHash("sha256").update(text, "utf8").digest("hex");

// An endless stream of 32-bit numbers: HMAC(key = serverSeed, message = "<message>:<step>"), each digest cut into
// big-endian 32-bit numbers, step 0, 1, 2 and so on. The message of a game is "clientSeed:nonce:<game>". Most games use
// HMAC-SHA256 (eight numbers per step); Blackjack, Keno, Mines and War use HMAC-SHA512 (sixteen numbers per step).
export function* uint32Stream(serverSeed, message, hash = "sha256") {
  for (let step = 0; ; step++) {
    const digest = createHmac(hash, serverSeed).update(`${message}:${step}`).digest();
    for (let i = 0; i < digest.length; i += 4) yield digest.readUInt32BE(i);
  }
}
export const gameStream = (serverSeed, clientSeed, nonce, game, hash = "sha256") => uint32Stream(serverSeed, `${clientSeed}:${nonce}:${game}`, hash);

// An integer in [0, range) by rejection sampling: numbers at or above the largest multiple of range are skipped.
export function unbiasedInt(stream, range) {
  const maxAcceptable = UINT32 - (UINT32 % range);
  for (;;) {
    const value = stream.next().value;
    if (value < maxAcceptable) return value % range;
  }
}
