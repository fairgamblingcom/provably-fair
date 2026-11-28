// Shuffle Dice.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Game Events", section "Dice".
// Reference cases: shuffle/audits/dice/02-rng/reference-cases.json.
import { bytesToFloat, hmacSha256 } from "./core.mjs";

// Rolls run from 0.00 to 100.00 in steps of 0.01. The article counts them itself: 10,000 + 1 = 10,001 outcomes.
export const OUTCOMES = 10001;
// Shuffle's game page puts the house edge at 1.00 % and the highest multiplier at (1 ÷ 0.01 %) × 0.99 = 9,900×, and
// shows a win chance of 49.5 % at 2× (https://shuffle.com/games/originals/dice, read 2026-11-20). All three are
// 99 divided by the stated chance in percent.
export const RETURN = 0.99;

// Shuffle's code calls generateFloats with cursor 0 and count 1: one float from the first four bytes of round 0.
export function result(serverSeed, clientSeed, nonce) {
  const message = `${clientSeed}:${nonce}:0`;
  const digest = hmacSha256(serverSeed, message);
  const bytes = [...digest.subarray(0, 4)];
  const float = bytesToFloat(bytes);
  return { message, digestHex: digest.toString("hex"), bytes, float, roll: Math.floor(float * OUTCOMES) / 100 };
}

// Settings are { target, direction }, direction "under" or "over". The game page words the bet as a roll over or
// under the target, so a roll equal to the target loses here in both directions. No source states that case.
export const wins = (roll, { target, direction }) => (direction === "under" ? roll < target : roll > target);

// The game page states the chance as the target itself: a 45 % chance is a roll over 55 or under 45.
// Counted in hundredths, so 100 − 99.99 is exactly 0.01.
export const statedChance = ({ target, direction }) => (direction === "under" ? Math.round(target * 100) : 10000 - Math.round(target * 100)) / 100;
// The multiplier is 99 divided by the stated chance, rounded to four decimals: the game shows 2.9703 at a chance of
// 33.33 % and pays 0.029703 for a bet of 0.01 (shuffle/audits/dice/02-rng/01c-bet-08-record.png).
export const multiplier = (settings) => Math.round(((RETURN * 100) / statedChance(settings)) * 10000) / 10000;
// The game takes chances from 0.01 % to 98 %: it shows "Minimum is 0.01" or "Maximum is 98" and locks the Bet button
// outside of them (shuffle/audits/dice/03-game-logic/03a-limit-test-1.png to 03a-limit-test-4.png).
export const MIN_CHANCE = 0.01;
export const MAX_CHANCE = 98;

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

// Exact win chance and RTP of one setting, counted over all 2^32 inputs. rtpIfTargetWins is the RTP the same setting
// would have if a roll equal to the target won.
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
    rtpIfTargetWins: ((winningInputs + counts[t]) / Number(INPUTS)) * multiplier(settings),
  };
}
