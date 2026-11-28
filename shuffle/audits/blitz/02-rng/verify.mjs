// Proves that every reference case of Shuffle Blitz reproduces, the seed commitment included. Run: node shuffle/audits/blitz/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { floats, sha256Hex } from "../../../provably-fair/core.mjs";
import { MAX_CARDS, MIN_CARDS, isRed, multiplier, multiplierFraction, rankOf, result } from "../../../provably-fair/blitz.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const units = (text) => BigInt(Math.round(Number(text) * 1e8));
const cut = ([numerator, denominator], places) => {
  const u = (numerator * 10n ** BigInt(places)) / denominator;
  const text = u.toString().padStart(places + 1, "0");
  return `${text.slice(0, text.length - places)}.${text.slice(text.length - places)}`;
};
const less = (a, b) => a[0] * b[1] < b[0] * a[1];
const add = (a, b) => [a[0] * b[1] + b[0] * a[1], a[1] * b[1]];

// Every reference case must reproduce: the cards, the seed commitment, and for the bets of the session the cards
// Shuffle sent, the number of cards before the first duplicate, the multiplier the game stated, the numbers and the
// multiplier on the bet record, the cards in Shuffle's verifier, the payout and the balance.
const cases = read("reference-cases.json");
let failures = 0;
// The balance holds more than the eight decimals the game shows, and it came into this session with a part beyond
// the eighth decimal that is not known. [low, high) is the range of that part, in units of 10^-8, that fits every
// balance the game showed. The check fails when no value fits.
let low = [0n, 1n];
let high = [1n, 1n];
let exact = null;
for (const c of cases) {
  const e = c.expected;
  const r = result(c.serverSeed, c.clientSeed, c.nonce, c.bet);
  const checks = [];
  if (e.cards) checks.push(["cards", r.cards, e.cards]);
  if (e.cardsInVerifier) checks.push(["cards in the verifier", floats(c.serverSeed, c.clientSeed, c.nonce, 52).map((f) => Math.floor(f * 52)).map((card) => rankOf(card) + (isRed(card) ? "r" : "b")), e.cardsInVerifier]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.amount) {
    const stake = units(c.amount.toFixed(8));
    const fraction = multiplierFraction(c.bet);
    const full = r.allUnique ? fraction : [0n, 1n];
    const payout = [full[0] * stake, full[1]];
    const statedProfit = (c.amount * (Number(cut(fraction, 2)) - 1)).toFixed(8);
    checks.push(["cards before the first duplicate", r.uniqueBeforeDuplicate, e.uniqueBeforeDuplicate], ["multiplier stated", cut(fraction, 2), e.multiplierStated], ["profit stated", statedProfit, e.profitStated]);
    checks.push(["multiplier", Math.abs((r.allUnique ? multiplier(c.bet) : 0) - e.multiplier) < 1e-12, true], ["multiplier on the record", Number(cut(full, 2)), e.multiplierOnRecord], ["unique cards on the record", c.bet.cards, e.uniqueCardsOnRecord], ["cards before the duplicate on the record", r.uniqueBeforeDuplicate, e.beforeDuplicateOnRecord]);
    checks.push(["payout", Number(payout[0] / payout[1]) / 1e8, e.payout], ["payout sent", Number(payout[0] / payout[1]) / 1e8, e.payoutSent]);
    exact ??= [units(e.balanceBeforeTheBet), 1n];
    for (const [shown, value] of [[e.balanceBeforeTheBet, exact], [e.balanceAfterTheBet, (exact = add(add(exact, [-stake, 1n]), payout))]]) {
      const least = add([units(shown), 1n], [-value[0], value[1]]);
      const most = add(least, [1n, 1n]);
      if (less(low, least)) low = least;
      if (less(most, high)) high = most;
    }
    checks.push(["a balance that fits everything shown so far", less(low, high), true]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
// The multiplier and the profit the game states for every number of cards must follow from the rule.
const payouts = read("../04-rtp-payouts/payouts.json");
for (const s of payouts.settings) {
  const shown = cut(multiplierFraction(s), 2);
  const got = [shown, (0.1 * (Number(shown) - 1)).toFixed(8)];
  if (!same(got, [s.multiplier, s.profitAtBet01])) {
    failures += 1;
    console.log(`FAIL  ${s.cards} cards: the rule gives ${got}, the game states ${[s.multiplier, s.profitAtBet01]}`);
  }
}
if (payouts.settings.length !== MAX_CARDS - MIN_CARDS + 1) {
  failures += 1;
  console.log("FAIL  payouts.json does not list every number of cards");
}
console.log(`reference cases   ${cases.length} cases and ${payouts.settings.length} settings, ${failures} failures`);

process.exit(failures ? 1 : 0);
