// Proves that every reference case of Shuffle Coinflip reproduces, the seed commitment included. Run: node shuffle/audits/coinflip/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { MAX_COINS, classicMultiplier, enumerateTarget, result, targetFraction, targetMultiplier, targetMultiplierStated, targetWays, targetWins } from "../../../provably-fair/coinflip.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const units = (text) => BigInt(Math.round(Number(text) * 1e8));
const cutUnits = ([numerator, denominator]) => numerator / denominator;

// Every reference case must reproduce: the flips, the seed commitment, and for the bets of the session the flips
// and the multiplier Shuffle sent, what the game stated, the multiplier, the payout and the number of flips on the bet
// record, the flips in Shuffle's verifier and the balance.
const cases = read("reference-cases.json");
let failures = 0;
// The balance holds more than the eight decimals the game shows, and it came into this session with a part beyond
// the eighth decimal that is not known. [low, high) is the range of that part, in units of 10^-8, that fits every
// balance the game showed. The check fails when no value fits.
let low = [0n, 1n];
let high = [1n, 1n];
let exact = null;
const less = (a, b) => a[0] * b[1] < b[0] * a[1];
const add = (a, b) => [a[0] * b[1] + b[0] * a[1], a[1] * b[1]];
for (const c of cases) {
  const all = result(c.serverSeed, c.clientSeed, c.nonce, { flips: MAX_COINS });
  const e = c.expected;
  const checks = [];
  if (e.values) checks.push(["values", all.values, e.values]);
  if (e.flips) checks.push(["flips", all.flips.slice(0, e.flips.length), e.flips]);
  if (e.flipsInVerifier) checks.push(["flips in the verifier", all.flips, e.flipsInVerifier]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.amount) {
    const stake = units(c.amount.toFixed(8));
    let paid = [0n, 1n];
    let flipsPlayed = 1;
    if (c.bet.mode === "classic") {
      const won = all.flips[0] === c.bet.side;
      if (won) paid = [196n, 100n];
      checks.push(["multiplier sent", won ? "1.96" : "0", e.multiplierSent]);
    } else if (c.bet.mode === "target") {
      const flips = all.flips.slice(0, c.bet.coins);
      const won = targetWins(flips, c.bet);
      if (won) paid = targetFraction(c.bet);
      flipsPlayed = c.bet.coins;
      checks.push(["multiplier stated", targetMultiplierStated(c.bet), e.multiplierStated], ["chance stated", ((Number(targetWays(c.bet)) / 2 ** c.bet.coins) * 100).toFixed(2), e.chanceStated]);
      checks.push(["multiplier sent", won ? Math.abs(Number(e.multiplierSent) - targetMultiplier(c.bet)) < 1e-12 : e.multiplierSent === "0", true], ["minimum on the record", c.bet.min, e.minOnRecord], ["side on the record", `Min. ${c.bet.side[0]}${c.bet.side.slice(1).toLowerCase()}`, e.minLabelOnRecord]);
    } else {
      let correct = 0;
      while (correct < c.bet.sides.length && all.flips[correct] === c.bet.sides[correct]) correct += 1;
      const cashedOut = correct === c.bet.sides.length;
      flipsPlayed = cashedOut ? correct : correct + 1;
      if (cashedOut) paid = [BigInt(98 * 2 ** correct), 100n];
      const ladder = Array.from({ length: correct }, (_, i) => classicMultiplier(i + 1));
      checks.push(["cashed out", cashedOut, e.cashedOut], ["cash-out stated after every correct call", ladder.map((m) => (c.amount * m).toFixed(8)), e.cashOutStated]);
      if (e.multipliersSent) checks.push(["multipliers sent", ladder.map(String).concat(cashedOut ? [] : ["0"]), e.multipliersSent]);
    }
    const multiplier = Number(paid[0]) / Number(paid[1]);
    const payout = [paid[0] * stake, paid[1]];
    checks.push(["multiplier", multiplier, e.multiplier], ["multiplier on the record", Math.floor(multiplier * 100 + 1e-9) / 100, e.multiplierOnRecord], ["flips on the record", flipsPlayed, e.flipsOnRecord]);
    checks.push(["payout", Number(cutUnits(payout)) / 1e8, e.payout]);
    if (e.payoutSent !== undefined) checks.push(["payout sent", Number(cutUnits(payout)) / 1e8, e.payoutSent]);
    // The balance: exact = the balance before the first bet of the session plus everything paid minus everything
    // staked, without the unknown part. Every balance shown narrows the range of that part.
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
// What the game states for every setting of Target mode must follow from the rule: 0.98 divided by the chance,
// rounded to four decimals, and the chance in percent. The game writes a chance of 0.1 % or more with two decimals
// and a smaller one with two significant digits.
const payouts = read("../04-rtp-payouts/payouts.json");
const percent = (chance) => (chance * 100 >= 0.1 ? (chance * 100).toFixed(2) : String(Number((chance * 100).toPrecision(2))));
for (const s of payouts.targetSettings) {
  const e = enumerateTarget(s);
  const got = [e.multiplierStated, Number(percent(e.chance))];
  const want = [s.multiplier, Number(s.chancePercent)];
  if (!same(got, want)) {
    failures += 1;
    console.log(`FAIL  target ${s.coins} coins, at least ${s.min}: the rule gives ${got}, the game states ${want}`);
  }
}
console.log(`reference cases   ${cases.length} cases and ${payouts.targetSettings.length} Target settings, ${failures} failures`);

process.exit(failures ? 1 : 0);
