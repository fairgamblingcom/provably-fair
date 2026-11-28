// Stake Dice.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Dice Roll". Reference cases: stake/audits/dice/02-rng/reference-cases.json.
import { bytesToFloat, hmacSha256 } from "./core.mjs";

// Rolls run from 0.00 to 100.00 in steps of 0.01.
export const OUTCOMES = 10001;
// Stake pays 99 divided by the stated chance in percent.
export const RETURN = 0.99;

// Dice needs four bytes, so it always reads round 0 of the stream.
export function result(serverSeed, clientSeed, nonce) {
  const message = `${clientSeed}:${nonce}:0`;
  const digest = hmacSha256(serverSeed, message);
  const bytes = [...digest.subarray(0, 4)];
  const float = bytesToFloat(bytes);
  return { message, digestHex: digest.toString("hex"), bytes, float, roll: Math.floor(float * OUTCOMES) / 100 };
}

// Settings are { target, direction }, direction "under" or "over". A roll equal to the target loses in both directions.
export const wins = (roll, { target, direction }) => (direction === "under" ? roll < target : roll > target);

// Stake states the chance as the target itself: Under 50.00 is shown as 50 %, although 0.00 to 100.00 are 10,001 rolls.
// Counted in hundredths, so 100 − 99.99 is exactly 0.01.
export const statedChance = ({ target, direction }) => (direction === "under" ? Math.round(target * 100) : 10000 - Math.round(target * 100)) / 100;
export const multiplier = (settings) => (RETURN * 100) / statedChance(settings);

// How many of the 2^32 possible four-byte inputs produce each roll. floor(k × 10001 / 2^32) cannot spread 2^32 inputs
// evenly over 10,001 rolls, so some rolls get one input more than others.
const INPUTS = 2n ** 32n;
export function inputsPerRoll() {
  const counts = new Array(OUTCOMES);
  let previous = 0n;
  for (let o = 1; o <= OUTCOMES; o++) {
    const edge = (BigInt(o) * INPUTS + BigInt(OUTCOMES) - 1n) / BigInt(OUTCOMES);
    counts[o - 1] = Number(edge - previous);
    previous = edge;
  }
  return counts;
}

// Exact win chance and RTP of one setting, counted over all 2^32 inputs.
export function enumerate(settings, counts = inputsPerRoll()) {
  const t = Math.round(settings.target * 100);
  let winningRolls = 0;
  let winningInputs = 0;
  for (let o = 0; o < OUTCOMES; o++) {
    if (settings.direction === "under" ? o < t : o > t) {
      winningRolls += 1;
      winningInputs += counts[o];
    }
  }
  const chance = winningInputs / Number(INPUTS);
  return {
    ...settings,
    winningRolls,
    winningInputs,
    chance,
    statedChance: statedChance(settings) / 100,
    multiplier: multiplier(settings),
    rtp: chance * multiplier(settings),
  };
}
