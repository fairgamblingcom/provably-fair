// Stake Flip.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Flip".
// Reference cases: stake/audits/flip/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

// A round has up to 20 flips. All 20 are fixed when the bet is placed.
export const FLIPS = 20;
// The multiplier before the first flip. Every correct pick doubles it.
export const RETURN = 0.98;

// One float per flip: "tails" if the float is 0.5 or less, otherwise "heads". The flips are used in this order.
export const sideOf = (float) => (float <= 0.5 ? "tails" : "heads");
export function result(serverSeed, clientSeed, nonce) {
  const draws = floats(serverSeed, clientSeed, nonce, FLIPS);
  return { floats: draws, flips: draws.map(sideOf) };
}

// How many of the picks, in order, are correct. The round ends at the first wrong pick.
export const correctPicks = (flips, picks) => {
  const firstWrong = picks.findIndex((pick, i) => pick !== flips[i]);
  return firstWrong === -1 ? picks.length : firstWrong;
};

// The multiplier after `correct` correct picks: 0.98 × 2^correct. The game shows it during the round and pays the bet
// amount times this value at the cash-out.
export const multiplier = (correct) => RETURN * 2 ** correct;

// Exact chance and RTP of cashing out after `picks` correct picks. A float is 0.5 or less for 2^31 + 1 of its 2^32
// values and above 0.5 for 2^31 − 1, so tails is likelier than heads by 2 in 2^32. The lowest chance belongs to
// picking heads every time, the highest to picking tails every time.
export function enumerate(picks) {
  const tails = 2n ** 31n + 1n;
  const heads = 2n ** 31n - 1n;
  const all = (2n ** 32n) ** BigInt(picks);
  const toNumber = (numerator) => Number((numerator * 10n ** 30n) / all) / 1e30;
  const pays = multiplier(picks);
  const minChance = toNumber(heads ** BigInt(picks));
  const maxChance = toNumber(tails ** BigInt(picks));
  return { picks, multiplier: pays, statedChance: 1 / 2 ** picks, minChance, maxChance, minRtp: minChance * pays, maxRtp: maxChance * pays };
}
