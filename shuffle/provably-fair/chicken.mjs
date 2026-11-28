// Shuffle Chicken.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Game Events", section "Chicken".
// Reference cases: shuffle/audits/chicken/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

export const TOTAL_LANES = 20;
// How many lanes the chicken can cross at each difficulty.
export const LANES = { easy: 19, medium: 17, hard: 15, expert: 10 };

// 20 − lanes floats, read from the start of the byte stream: value = floor(float × (20 − index)). The danger lane is
// the smallest value. Lanes are counted from 0: the lanes before the danger lane are safe.
// Shuffle's server reports the values in another form, `blocked`: each value counts through the lanes that are not
// blocked yet, with the loop of Mines, so the list holds 20 − lanes different lanes. The documentation does not
// mention this step. It never changes the smallest value: a value only moves up past lanes that are blocked already,
// and the first value that is the smallest has no blocked lane below it.
export function result(serverSeed, clientSeed, nonce, { difficulty }) {
  const count = TOTAL_LANES - LANES[difficulty];
  const draws = floats(serverSeed, clientSeed, nonce, count);
  const values = draws.map((float, index) => Math.floor(float * (TOTAL_LANES - index)));
  const blocked = [];
  for (const value of values) {
    let lane = value;
    for (let i = 0; i <= lane; i++) if (blocked.includes(i)) lane += 1;
    blocked.push(lane);
  }
  return { floats: draws, values, blocked, dangerLane: Math.min(...values) };
}

// The chance that the first `crossed` lanes are safe, as an exact fraction for even draws: every value must be at
// least `crossed`, and value i has 20 − i equally likely results.
export function chanceFraction({ difficulty }, crossed) {
  let numerator = 1n;
  let denominator = 1n;
  for (let i = 0; i < TOTAL_LANES - LANES[difficulty]; i++) {
    numerator *= BigInt(Math.max(0, TOTAL_LANES - i - crossed));
    denominator *= BigInt(TOTAL_LANES - i);
  }
  return [numerator, denominator];
}

// The multiplier after `crossed` lanes as an exact fraction: 0.98 divided by the chance that they are all safe. The
// game shows it with two decimals, cut off, and pays on the full value.
export const RETURN = 0.98;
export function multiplierFraction(settings, crossed) {
  const [numerator, denominator] = chanceFraction(settings, crossed);
  return [98n * denominator, 100n * numerator];
}
export const multiplier = (settings, crossed) => {
  const [numerator, denominator] = multiplierFraction(settings, crossed);
  return Number(numerator) / Number(denominator);
};

// The outcome of a round in which the player tries to cross `lanes` lanes and then cashes out.
export const play = (dangerLane, lanes) => (lanes > dangerLane ? { lost: true, crossed: dangerLane } : { lost: false, crossed: lanes });

export function enumerate({ difficulty, lanes }) {
  const [numerator, denominator] = chanceFraction({ difficulty }, lanes);
  return { difficulty, lanes, chance: Number(numerator) / Number(denominator), multiplier: multiplier({ difficulty }, lanes), rtp: RETURN };
}
