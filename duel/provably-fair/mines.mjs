// Duel Mines.
// Specification: duel/docs/provably-fair-2026-11-24.md, "Calculation Code of the Verifier", section "Mines".
// Reference cases: duel/audits/mines/02-rng/reference-cases.json.
import { pick } from "./shuffle.mjs";

export const FIELD = 25;
// The mines are the first `minesCount` positions of the shuffle, sorted. Tiles are numbered 0 to 24 as the game does.
export const mines = (serverSeed, clientSeed, nonce, minesCount) => pick(serverSeed, clientSeed, nonce, FIELD, minesCount);

// A cash-out after k safe tiles pays 0.999 times the fair multiplier C(25, k) / C(25 − mines, k), not rounded: the
// eleven cash-outs of the session were paid exactly that, read from the balance to six decimals.
const choose = (n, k) => {
  let c = 1;
  for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1);
  return c;
};
export const RETURN = 0.999;
export const fairMultiplier = (minesCount, k) => choose(FIELD, k) / choose(FIELD - minesCount, k);
export const multiplier = (minesCount, k) => RETURN * fairMultiplier(minesCount, k);
export const chance = (minesCount, k) => 1 / fairMultiplier(minesCount, k);
