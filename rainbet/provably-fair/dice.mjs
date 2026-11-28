// Rainbet Dice.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "Dice", "Current Logic" (since 2026-03-27).
// Reference cases: rainbet/audits/dice/02-rng/reference-cases.json.
import { gameStream, unbiasedInt } from "./core.mjs";

export const RANGE = 10_000;

// The roll is an unbiased integer from 0 to 9,999 divided by 100: 0.00 to 99.99.
export function result(serverSeed, clientSeed, nonce) {
  const value = unbiasedInt(gameStream(serverSeed, clientSeed, nonce, "dice"), RANGE);
  return { value, roll: value / 100 };
}

// Settings are { target, over }. Roll over wins when the roll is at least the target, roll under when it is below.
export const wins = (value, { target, over }) => (over ? Math.round(target * 100) <= value : Math.round(target * 100) > value);
// Winning rolls out of 10,000.
export const winningRolls = ({ target, over }) => (over ? RANGE - Math.round(target * 100) : Math.round(target * 100));
export const chance = (settings) => winningRolls(settings) / RANGE;
