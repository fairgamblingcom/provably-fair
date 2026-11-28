// Stake Moles.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Moles" and "Shuffle of Game Events".
// Reference cases: stake/audits/moles/02-rng/reference-cases.json.
import { byteStream, bytesToFloat, inputsPerIndex } from "./core.mjs";

// The board has 7 holes, numbered 0 to 6 from the top left to the bottom right: two in the top row, three in the
// middle row, two in the bottom row.
export const HOLES = 7;
export const MOLES = [1, 2, 3, 4, 5, 6];
// A game lasts up to 8 rounds with one mole and up to 9 rounds with two to six moles.
export const roundsOf = (moles) => (moles === 1 ? 8 : 9);
// The multiplier before the first round. Every round won multiplies it by holes / moles.
export const RETURN = 0.98;

// Every round places the moles anew, one float per mole: index = floor(float × holes left), then that hole leaves the
// pool of the round. The floats run on from round to round, so round r uses the floats (r − 1) × moles onwards.
// Six moles over nine rounds need 54 floats, 216 bytes, so the stream runs over rounds 0 to 6 of the HMAC.
// All rounds are fixed when the bet is placed, also the ones that are never played.
export function result(serverSeed, clientSeed, nonce, { moles }) {
  const stream = byteStream(serverSeed, clientSeed, nonce);
  const rounds = Array.from({ length: roundsOf(moles) }, () => {
    const pool = [...Array(HOLES).keys()];
    return Array.from({ length: moles }, () => {
      const float = bytesToFloat([stream.next().value, stream.next().value, stream.next().value, stream.next().value]);
      return pool.splice(Math.floor(float * pool.length), 1)[0];
    });
  });
  return { rounds };
}

// The player picks one hole per round. A hole with a mole wins the round, an empty hole ends the game and the bet is
// lost. Returns how many rounds the picks win before the first miss.
export function roundsWon(rounds, picks) {
  let won = 0;
  while (won < picks.length && rounds[won].includes(picks[won])) won += 1;
  return won;
}

// The multiplier after `rounds` rounds won: 0.98 × (7 / moles)^rounds. Stake pays the bet amount times this value,
// not rounded to the two decimals the game displays.
export function multiplier({ moles, rounds }) {
  let value = RETURN;
  for (let i = 0; i < rounds; i++) value *= HOLES / moles;
  return value;
}
// The multiplier as the game displays it: two decimals, a half rounds up. Computed in whole numbers.
export function shownMultiplier({ moles, rounds }) {
  const numerator = 98n * 7n ** BigInt(rounds);
  const denominator = BigInt(moles) ** BigInt(rounds);
  return Number((2n * numerator + denominator) / (2n * denominator)) / 100;
}

const INPUTS = 2n ** 32n;
const toNumber = (numerator, denominator) => Number((numerator * 10n ** 30n) / denominator) / 1e30;

// Exact chance that one given hole has a mole in a round, for every hole, as a share of 2^(32 × moles) inputs.
// The state is the position of the hole in the pool. The indexes are not perfectly even, so the holes differ very
// slightly.
export function moleChanceByHole(moles) {
  let scale = 1n;
  for (let j = 0; j < moles; j++) scale *= INPUTS;
  return Array.from({ length: HOLES }, (_, hole) => {
    let empty = new Map([[hole, 1n]]);
    for (let j = 0; j < moles; j++) {
      const counts = inputsPerIndex(HOLES - j);
      const next = new Map();
      for (const [position, weight] of empty) {
        counts.forEach((count, index) => {
          if (index === position) return;
          const moved = index < position ? position - 1 : position;
          next.set(moved, (next.get(moved) ?? 0n) + weight * count);
        });
      }
      empty = next;
    }
    let stillEmpty = 0n;
    for (const weight of empty.values()) stillEmpty += weight;
    return { withMole: scale - stillEmpty, scale };
  });
}

// Win chance and RTP of one plan { moles, rounds }: win `rounds` rounds, then cash out. The lowest and the highest
// chance are exact bounds: the player picks the least likely or the most likely hole in every round.
export function enumerate({ moles, rounds }) {
  const holes = moleChanceByHole(moles);
  const sorted = holes.map((h) => h.withMole).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const scale = holes[0].scale ** BigInt(rounds);
  const pays = multiplier({ moles, rounds });
  const minChance = toNumber(sorted[0] ** BigInt(rounds), scale);
  const maxChance = toNumber(sorted[HOLES - 1] ** BigInt(rounds), scale);
  return { moles, rounds, statedChance: (moles / HOLES) ** rounds, minChance, maxChance, multiplier: pays, shownMultiplier: shownMultiplier({ moles, rounds }), minRtp: minChance * pays, maxRtp: maxChance * pays };
}

export { inputsPerIndex };
