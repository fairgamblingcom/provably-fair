// Proves that every reference case of Shuffle Mines reproduces, the seed commitment included. Run: node shuffle/audits/mines/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { TILES, multiplier, multiplierFraction, play, result } from "../../../provably-fair/mines.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sorted = (list) => [...list].sort((a, b) => a - b);
// A positive amount or multiplier cut off after `places` decimals, from its exact fraction.
const cut = ([numerator, denominator], places, factor = 1n) => {
  const units = (numerator * factor * 10n ** BigInt(places)) / denominator;
  const text = units.toString().padStart(places + 1, "0");
  return `${text.slice(0, text.length - places)}.${text.slice(text.length - places)}`;
};
// How far a decimal string lies from a fraction, in units of 10^-19.
const distance = (text, [numerator, denominator]) => {
  const [whole, decimals = ""] = text.split(".");
  const sent = BigInt(whole + decimals.padEnd(21, "0").slice(0, 21));
  const exact = (numerator * 10n ** 21n) / denominator;
  const d = sent > exact ? sent - exact : exact - sent;
  return Number(d) / 100;
};

// Every reference case must reproduce: the values and the mines in the order placed where the source states them,
// the seed commitment, and for the rounds of the session the mines Shuffle sent, the multiplier it sent after every
// safe tile (it must agree with the exact fraction to 18 decimals), what the game stated after every safe tile, the
// board and the multiplier on the bet record, the mines Shuffle's verifier shows, the payout and the balance before
// the bet and after the round.
const cases = read("reference-cases.json");
let failures = 0;
let multipliersChecked = 0;
let balance;
let rounded;
const cutOffWouldDiffer = [];
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce, c.bet);
  const e = c.expected;
  const checks = [];
  if (e.values) checks.push(["values", r.draws.map((d) => d.value), e.values]);
  if (e.mines) checks.push(["mines", r.mines, e.mines]);
  if (e.minesSorted) checks.push(["mines, sorted", sorted(r.mines), e.minesSorted]);
  if (e.minesInVerifier) checks.push(["mines in the verifier", sorted(r.mines), e.minesInVerifier]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.amount) {
    const outcome = play(r.mines, c.bet.picks);
    const cents = BigInt(Math.round(c.amount * 1e8));
    const stake = [cents, 10n ** 8n];
    const safe = c.bet.picks.slice(0, outcome.gems);
    e.multipliersSent.forEach((sent, i) => {
      if (i < outcome.gems) {
        multipliersChecked += 1;
        checks.push([`multiplier sent after tile ${i + 1}, distance in 1e-19`, distance(sent, multiplierFraction(c.bet, i + 1)) < 10, true]);
      } else checks.push([`multiplier sent after tile ${i + 1}`, sent, "0"]);
    });
    const stated = safe.map((tile, i) => {
      const now = multiplierFraction(c.bet, i + 1);
      const more = i + 1 < TILES - c.bet.mines;
      return { tile, cashout: cut([now[0] * stake[0], now[1] * stake[1]], 8), current: cut(now, 2), next: more ? cut(multiplierFraction(c.bet, i + 2), 2) : null };
    });
    const full = outcome.lost ? [0n, 1n] : multiplierFraction(c.bet, outcome.gems);
    const payout = Number(cut([full[0] * stake[0], full[1] * stake[1]], 8));
    checks.push(["stated after every tile", stated, e.statedAfterEveryTile], ["cashed out", !outcome.lost, e.cashedOut], ["tiles played", outcome.lost ? outcome.gems + 1 : outcome.gems, c.bet.picks.length]);
    checks.push(["multiplier", outcome.lost ? 0 : multiplier(c.bet, outcome.gems), e.multiplier], ["multiplier on the record", Number(cut(full, 2)), e.multiplierOnRecord]);
    checks.push(["mines on the record", sorted(r.mines), e.minesOnRecord], ["safe tiles on the record", sorted(safe), e.safeTilesOnRecord]);
    checks.push(["payout", payout, e.payout], ["payout sent", payout, e.payoutSent]);
    // The balance. Shuffle shows it with eight decimals, cut off, and credits a cash-out with its full value: the
    // balance is carried here as an exact fraction from the first round on.
    balance ??= [BigInt(Math.round(Number(e.balanceBeforeTheBet) * 1e8)), 10n ** 8n];
    checks.push(["balance before the bet", cut(balance, 8), e.balanceBeforeTheBet]);
    balance = [balance[0] * stake[1] - stake[0] * balance[1], balance[1] * stake[1]];
    balance = [balance[0] * full[1] * stake[1] + full[0] * stake[0] * balance[1], balance[1] * full[1] * stake[1]];
    checks.push(["balance after the round", cut(balance, 8), e.balanceAfterTheRound]);
    // With payouts cut off to eight decimals the balance would be this instead.
    rounded = Number((rounded ?? Number(e.balanceBeforeTheBet)) - c.amount + payout).toFixed(8);
    if (rounded !== e.balanceAfterTheRound) cutOffWouldDiffer.push(c.nonce);
    rounded = Number(rounded);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases and ${multipliersChecked} multipliers, ${failures} failures`);
if (cutOffWouldDiffer.length) console.log(`                  the balance holds more than eight decimals: with payouts cut off it would differ after round ${cutOffWouldDiffer.join(", ")}`);

process.exit(failures ? 1 : 0);
