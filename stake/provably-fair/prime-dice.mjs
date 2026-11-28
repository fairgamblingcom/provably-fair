// Stake Prime Dice.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Primedice".
// Reference cases: stake/audits/prime-dice/02-rng/reference-cases.json.
import { bytesToFloat, hmacSha256 } from "./core.mjs";

// Rolls run from 0.00 to 100.00 in steps of 0.01, the same roll as Stake Dice.
export const OUTCOMES = 10001;
// Stake pays 99 divided by the stated chance in percent.
export const RETURN = 0.99;
// The three ways to bet. Targets are given in ascending order.
export const MODES = { between: 2, outside: 2, betweenTwo: 4 };

// Prime Dice needs four bytes, so it always reads round 0 of the stream.
export function result(serverSeed, clientSeed, nonce) {
  const message = `${clientSeed}:${nonce}:0`;
  const digest = hmacSha256(serverSeed, message);
  const bytes = [...digest.subarray(0, 4)];
  const float = bytesToFloat(bytes);
  return { message, digestHex: digest.toString("hex"), bytes, float, roll: Math.floor(float * OUTCOMES) / 100 };
}

// Settings are { mode, targets }. A roll equal to a target loses in every mode:
// between [a, b] wins for a < roll < b, outside [a, b] for roll < a or roll > b,
// betweenTwo [a, b, c, d] for a < roll < b or c < roll < d. Compared in whole hundredths.
const hundredths = (value) => Math.round(value * 100);
export function wins(roll, { mode, targets }) {
  const r = hundredths(roll);
  const [a, b, c, d] = targets.map(hundredths);
  if (mode === "between") return r > a && r < b;
  if (mode === "outside") return r < a || r > b;
  return (r > a && r < b) || (r > c && r < d);
}

// How many of the 10,001 rolls win.
export function winningRolls(settings) {
  let count = 0;
  for (let o = 0; o < OUTCOMES; o++) if (wins(o / 100, settings)) count += 1;
  return count;
}

// Stake states the chance as the number of winning rolls in hundredths of a percent: 4,999 winning rolls are shown as
// 49.99 %, although 0.00 to 100.00 are 10,001 rolls. The multiplier is 99 divided by this chance, not rounded.
export const statedChance = (settings) => winningRolls(settings) / 100;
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
  let rolls = 0;
  let winningInputs = 0;
  for (let o = 0; o < OUTCOMES; o++) {
    if (wins(o / 100, settings)) {
      rolls += 1;
      winningInputs += counts[o];
    }
  }
  const chance = winningInputs / Number(INPUTS);
  const pays = (RETURN * 10000) / rolls;
  return { ...settings, winningRolls: rolls, winningInputs, chance, statedChance: rolls / 10000, multiplier: pays, rtp: chance * pays };
}
