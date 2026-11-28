// Stake Pump.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Pump" and "Shuffle of Game Events".
// Reference cases: stake/audits/pump/02-rng/reference-cases.json.
import { floats, inputsPerIndex } from "./core.mjs";

// A round has 25 pump positions, numbered 1 to 25. The difficulty sets how many of them pop the balloon.
export const POSITIONS = 25;
export const DIFFICULTIES = { easy: { pops: 1 }, medium: { pops: 3 }, hard: { pops: 5 }, expert: { pops: 10 } };
// The multiplier before the first pump.
export const RETURN = 0.98;

// One float per pop position: index = floor(float × positions left), then that position leaves the pool. The pop
// point is the lowest of them: the balloon survives every pump before it and pops on the pump with that number.
export function result(serverSeed, clientSeed, nonce, { difficulty }) {
  const { pops } = DIFFICULTIES[difficulty];
  const pool = Array.from({ length: POSITIONS }, (_, i) => i + 1);
  const draws = floats(serverSeed, clientSeed, nonce, pops).map((float) => {
    const positionsLeft = pool.length;
    const index = Math.floor(float * positionsLeft);
    return { float, positionsLeft, index, position: pool.splice(index, 1)[0] };
  });
  const popPositions = draws.map((d) => d.position);
  return { draws, popPositions, popPoint: Math.min(...popPositions) };
}

// How many pumps of the planned ones the balloon survives.
export const pumpsSurvived = (popPoint, planned) => Math.min(planned, popPoint - 1);

// The multiplier after `pumps` pumps: 0.98 × C(25, pumps) / C(25 − pops, pumps). Computed step by step in this
// order and written with two decimals, the result is the value on the ladder the game shows, for all 81 steps of the
// four difficulties. At the cash-out Stake pays the bet amount times the value that is not rounded.
export function multiplier({ difficulty }, pumps) {
  const { pops } = DIFFICULTIES[difficulty];
  let value = RETURN;
  for (let i = 0; i < pumps; i++) value *= (POSITIONS - i) / (POSITIONS - pops - i);
  return value;
}
export const shownMultiplier = (settings, pumps) => multiplier(settings, pumps).toFixed(2);
export const maxPumps = ({ difficulty }) => POSITIONS - DIFFICULTIES[difficulty].pops;

// Exact chance and RTP of cashing out after `pumps` pumps: the chance that none of the pop positions is among the
// first `pumps` positions. The draws are not perfectly even, because 2^32 floats do not split evenly over 25
// positions. The lowest and the highest chance are exact bounds for the pool as it stands at every draw.
export function enumerate({ difficulty }, pumps) {
  const { pops } = DIFFICULTIES[difficulty];
  let lowest = 1n;
  let highest = 1n;
  let scale = 1n;
  for (let j = 0; j < pops; j++) {
    const counts = inputsPerIndex(POSITIONS - j).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const fewest = counts.slice(0, pumps).reduce((a, b) => a + b, 0n);
    const most = counts.slice(-pumps).reduce((a, b) => a + b, 0n);
    lowest *= 2n ** 32n - most;
    highest *= 2n ** 32n - fewest;
    scale *= 2n ** 32n;
  }
  const toNumber = (numerator, denominator) => Number((numerator * 10n ** 30n) / denominator) / 1e30;
  const choose = (n, k) => {
    let value = 1n;
    for (let i = 0n; i < BigInt(k); i++) value = (value * (BigInt(n) - i)) / (i + 1n);
    return value;
  };
  const pays = multiplier({ difficulty }, pumps);
  const minChance = toNumber(lowest, scale);
  const maxChance = toNumber(highest, scale);
  return { difficulty, pumps, multiplier: pays, shown: pays.toFixed(2), statedChance: toNumber(choose(POSITIONS - pops, pumps), choose(POSITIONS, pumps)), minChance, maxChance, minRtp: minChance * pays, maxRtp: maxChance * pays };
}

export { inputsPerIndex };
