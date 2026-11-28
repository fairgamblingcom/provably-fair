// Duel Beef (Cross Road in Duel's data).
// Specification: duel/docs/provably-fair-2026-11-24.md, "Calculation Code of the Verifier", section "Beef". The
// payout tables are those the game loads from /api/v2/cross-road/config: duel/audits/beef/04-rtp-payouts/payout-tables.json.
import { shuffled } from "./shuffle.mjs";

// 20 positions; Easy has 1 death point, Medium 3, Hard 5, Extreme 10. The positions are shuffled as in Mines, the
// first ones are the death points, and the lowest decides: death point d ends the round at step d + 1.
export const DEATH_POINTS = { easy: 1, medium: 3, hard: 5, extreme: 10 };
export const GRID = 20;
export function deathStep(serverSeed, clientSeed, nonce, difficulty) {
  const points = shuffled(serverSeed, clientSeed, nonce, GRID).slice(0, DEATH_POINTS[difficulty]);
  return Math.min(...points) + 1;
}
// Chance to survive s steps: none of the death points lies among the first s positions.
export function survival(difficulty, s) {
  const k = DEATH_POINTS[difficulty];
  let p = 1;
  for (let i = 0; i < s; i++) p *= (GRID - k - i) / (GRID - i);
  return p;
}
