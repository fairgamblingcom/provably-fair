// Gamdom Pocket Dice.
// Specification: gamdom/docs/provably-fair-2026-11-24.md, "Sample Code", section "Pocket Dice".
// Reference cases: gamdom/audits/pocket-dice/02-rng/reference-cases.json.
import { digestHex } from "./core.mjs";

// createPocketDice: two dice from the first 8 hex characters, 4 per die: floor(value / 65536 × 6) + 1.
export const dieOf = (hex4) => Math.floor((parseInt(hex4, 16) / 65536) * 6) + 1;
export function result(serverSeed, clientSeed, nonce) {
  const hex = digestHex(serverSeed, clientSeed, nonce);
  const dice = [dieOf(hex.slice(0, 4)), dieOf(hex.slice(4, 8))];
  // generateRiskRoll: every roll of the Risk Mode takes the next 4 hex characters. The hex holds 30 of them.
  const riskRolls = Array.from({ length: 30 }, (_, i) => dieOf(hex.slice(8 + 4 * i, 12 + 4 * i)));
  return { hex, dice, total: dice[0] + dice[1], riskRolls };
}

// A bet under T wins on a total below T, a bet over T on a total above T. A total equal to T loses: bet 5 of the
// session was under 8, rolled 8 and paid nothing (gamdom/audits/pocket-dice/02-rng/01c-bet-05-record.png).
export const wins = (total, { direction, target }) => (direction === "under" ? total < target : total > target);

// The chance of a win on fair dice and the multiplier the server sends: 0.99 divided by it, rounded to four decimals.
// Under 7 wins on 15 of 36 totals: 0.99 × 36 / 15 = 2.376.
export function fairWays({ direction, target }) {
  let ways = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (wins(a + b, { direction, target })) ways += 1;
  return ways;
}
export const multiplier = (settings) => Number(((0.99 * 36) / fairWays(settings)).toFixed(4));

// The payout through Gamdom's coins, 1,500 to the US dollar, cut to whole coins: 0.01 is 15 coins, and 2.376× is
// 35.64 coins, paid as 35 (bet 13).
export function payoutUnits(betInUnit, m) {
  const betCoins = Math.round((betInUnit * 1500) / 1_000_000);
  const winCoins = Math.floor(betCoins * m);
  return { betCoins, winCoins, winInUnit: Math.round((winCoins * betInUnit) / betCoins) };
}

// How many of the 65,536 values of 4 hex characters give each face.
export function faceCounts() {
  const counts = [0, 0, 0, 0, 0, 0];
  for (let v = 0; v < 65536; v++) counts[Math.floor((v / 65536) * 6)] += 1;
  return counts;
}

// Exact chance of a win with the 16-bit dice, and the RTP of the multiplier.
export function enumerate(settings) {
  const c = faceCounts();
  let p = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (wins(a + b, settings)) p += (c[a - 1] * c[b - 1]) / 65536 ** 2;
  const m = multiplier(settings);
  return { ...settings, ways: fairWays(settings), chance: p, multiplier: m, rtp: p * m };
}
export const SETTINGS = [
  ...Array.from({ length: 10 }, (_, i) => ({ direction: "under", target: i + 3 })),
  ...Array.from({ length: 10 }, (_, i) => ({ direction: "over", target: i + 2 })),
];
