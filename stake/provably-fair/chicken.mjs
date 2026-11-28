// Stake Chicken.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Chicken" and "Shuffle of Game Events".
// Reference cases: stake/audits/chicken/02-rng/reference-cases.json.
import { floats, inputsPerIndex } from "./core.mjs";

// A round has 20 step positions, numbered 1 to 20. The difficulty sets how many of them kill the chicken.
export const POSITIONS = 20;
export const DIFFICULTIES = { easy: { deaths: 1 }, medium: { deaths: 3 }, hard: { deaths: 5 }, expert: { deaths: 10 } };
export const RETURN = 0.98;

// One float per death position: index = floor(float × positions left), then that position leaves the pool. The
// death point is the lowest of them: the chicken survives every step before it and dies on the step with that number.
export function result(serverSeed, clientSeed, nonce, { difficulty }) {
  const { deaths } = DIFFICULTIES[difficulty];
  const pool = Array.from({ length: POSITIONS }, (_, i) => i + 1);
  const draws = floats(serverSeed, clientSeed, nonce, deaths).map((float) => {
    const positionsLeft = pool.length;
    const index = Math.floor(float * positionsLeft);
    return { float, positionsLeft, index, position: pool.splice(index, 1)[0] };
  });
  const deathPositions = draws.map((d) => d.position);
  return { draws, deathPositions, deathPoint: Math.min(...deathPositions) };
}

// How many steps of the planned ones the chicken survives.
export const stepsSurvived = (deathPoint, planned) => Math.min(planned, deathPoint - 1);

// The multiplier after `steps` steps: 0.98 divided by the chance of surviving them, C(20 − deaths, steps) / C(20, steps).
// Computed in this order and written with two decimals, the result is the value on the ladder the game shows, for
// all 61 steps of the four difficulties. At the cash-out Stake pays the bet amount times the value that is not
// rounded.
export function multiplier({ difficulty }, steps) {
  const { deaths } = DIFFICULTIES[difficulty];
  let chance = 1;
  for (let i = 0; i < steps; i++) chance *= (POSITIONS - deaths - i) / (POSITIONS - i);
  return RETURN / chance;
}
export const shownMultiplier = (settings, steps) => multiplier(settings, steps).toFixed(2);
export const maxSteps = ({ difficulty }) => POSITIONS - DIFFICULTIES[difficulty].deaths;

// Exact chance and RTP of cashing out after `steps` steps: the chance that none of the death positions is among the
// first `steps` positions. The lowest and the highest chance are exact bounds for the pool as it stands at every
// draw.
export function enumerate({ difficulty }, steps) {
  const { deaths } = DIFFICULTIES[difficulty];
  let lowest = 1n;
  let highest = 1n;
  let scale = 1n;
  for (let j = 0; j < deaths; j++) {
    const counts = inputsPerIndex(POSITIONS - j).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    lowest *= 2n ** 32n - counts.slice(-steps).reduce((a, b) => a + b, 0n);
    highest *= 2n ** 32n - counts.slice(0, steps).reduce((a, b) => a + b, 0n);
    scale *= 2n ** 32n;
  }
  const toNumber = (numerator, denominator) => Number((numerator * 10n ** 30n) / denominator) / 1e30;
  const choose = (n, k) => {
    let value = 1n;
    for (let i = 0n; i < BigInt(k); i++) value = (value * (BigInt(n) - i)) / (i + 1n);
    return value;
  };
  const pays = multiplier({ difficulty }, steps);
  const minChance = toNumber(lowest, scale);
  const maxChance = toNumber(highest, scale);
  return { difficulty, steps, multiplier: pays, shown: pays.toFixed(2), statedChance: toNumber(choose(POSITIONS - deaths, steps), choose(POSITIONS, steps)), minChance, maxChance, minRtp: minChance * pays, maxRtp: maxChance * pays };
}

export { inputsPerIndex };
