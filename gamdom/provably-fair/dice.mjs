// Gamdom Dice.
// Specification: gamdom/docs/provably-fair-2026-11-24.md, "Sample Code", section "Dice" (verifyDiceRoll.js).
// Reference cases: gamdom/audits/dice/02-rng/reference-cases.json.
import { UNIFORM_MAX, digestHex, uniform40 } from "./core.mjs";

// The roll is the value up to 10^12 modulo 10^9: 0 to 999,999,999, shown divided by 10^7 as 0 to 99.9999999. The
// server sends it as rollResult, the game shows it cut to two decimals.
export const VALUES = 1_000_000_000;
export function result(serverSeed, clientSeed, nonce) {
  const hex = digestHex(serverSeed, clientSeed, nonce);
  const { value, step } = uniform40(hex);
  const rollResult = value === null ? VALUES - 1 : value % VALUES;
  return { hex, step, rollResult, roll: rollResult / 1e7 };
}

// A bet is sent as rollType OVER or UNDER and rollOver, an integer on the same scale. OVER wins above it, UNDER below.
// A roll equal to rollOver loses in both directions.
export const wins = (rollResult, { rollType, rollOver }) => (rollType === "OVER" ? rollResult > rollOver : rollResult < rollOver);
export const winningValues = ({ rollType, rollOver }) => (rollType === "OVER" ? VALUES - 1 - rollOver : rollOver);

// The payout of a win: the stake in units of 0.000001 times (1 / chance) × 0.99, in double precision and cut to whole
// units. (1 / 0.75) × 0.99 is 1.3199999999999998 in doubles, so 0.01 at a chance of 75 % paid 0.013199
// (gamdom/audits/dice/02-rng/01c-bet-03-record.png). This form reproduces all six wins of the session.
export const RETURN = 0.99;
export const multiplier = (settings) => (1 / (winningValues(settings) / VALUES)) * RETURN;
export const payoutUnits = (betUnits, settings) => Math.floor(betUnits * multiplier(settings));

// The game takes a win chance from 0.02 % to 98 % in steps of 0.01 (Roll Under) or to 98.01 % (Roll Over). A chance
// typed in percent becomes rollOver = chance × 10^7 (Roll Under) or 10^9 − 1 − chance × 10^7 (Roll Over), so the bet
// wins on exactly chance × 10^7 values.
export const settingOf = (direction, chanceHundredths) =>
  direction === "under" ? { rollType: "UNDER", rollOver: chanceHundredths * 100_000 } : { rollType: "OVER", rollOver: VALUES - 1 - chanceHundredths * 100_000 };

// Exact chance and RTP of one setting. The value up to 10^12 is uniform over 10^12 + 1 numbers, so roll 0 has 1,001 of
// them and every other roll 1,000.
const TOTAL = UNIFORM_MAX + 1;
export function enumerate(settings) {
  const k = winningValues(settings);
  const includesZero = settings.rollType === "UNDER" && settings.rollOver > 0;
  const weight = 1000 * k + (includesZero ? 1 : 0);
  const chance = weight / TOTAL;
  return { ...settings, winningValues: k, chance, multiplier: multiplier(settings), rtp: chance * multiplier(settings) };
}
