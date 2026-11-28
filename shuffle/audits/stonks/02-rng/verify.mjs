// Proves that every reference case of Shuffle Stonks reproduces: the prices of the documentation and both bets. Run: node shuffle/audits/stonks/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { PAYOUT_SHARE, bustMove, prices } from "../../../provably-fair/stonks.mjs";

// Every reference case must reproduce: the prices from the round hash and the Bitcoin block hash, and for the bets
// the entry and exit price on the record, the tick that ended the bet, the payout and the change of the balance.
const cases = JSON.parse(readFileSync(new URL("reference-cases.json", import.meta.url), "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let failures = 0;
for (const c of cases) {
  const e = c.expected;
  const checks = [];
  if (e.prices) checks.push(["prices", prices(c.roundHash, c.bitcoinBlockHash, c.fromTick + e.prices.length - 1, c.fromTick), e.prices]);
  if (c.bet) {
    // The prices from the start tick to the end tick of the bet. The record shows the entry and the exit price with
    // two decimals. A bet on a rising price is closed at the first tick at or below the bust price, a bet on a
    // falling price at the first tick at or above it, and it is cashed out at the first tick that reaches the
    // multiplier it was set to.
    const path = prices(c.roundHash, c.bitcoinBlockHash, e.endTick, e.startTick);
    const entry = path[0];
    const direction = c.bet.side === "up" ? 1 : -1;
    const bust = entry * (1 - direction * bustMove(c.bet.leverage));
    const busted = (price) => (direction === 1 ? price <= bust : price >= bust);
    const multiple = (price) => 1 + direction * c.bet.leverage * (price / entry - 1);
    const firstEnd = path.findIndex((price, i) => i > 0 && (busted(price) || multiple(price) >= c.bet.cashOutAt));
    if (e.entryPriceOnRecord) checks.push(["entry price on the record", entry.toFixed(2), e.entryPriceOnRecord.toFixed(2)]);
    checks.push(["exit price on the record", path.at(-1).toFixed(2), e.exitPriceOnRecord.toFixed(2)]);
    // A bet that is not busted pays the stake times the multiple at the exit price, less the fee of 2 %, cut to
    // eight decimals. Shuffle keeps more decimals in the balance, so the shown balances may differ by one.
    const gross = busted(path.at(-1)) ? 0 : c.bet.amount * multiple(path.at(-1)) * PAYOUT_SHARE;
    const payout = Math.floor(gross * 1e8 + 1e-6) / 1e8;
    checks.push(["payout", payout, e.payout]);
    const change = Number(e.balanceAfter) - Number(e.balanceBefore);
    checks.push(["balance change", Math.abs(change - (gross - c.bet.amount)) < 1.5e-8, true]);
    checks.push(["first tick that ends the bet", e.startTick + firstEnd, e.endTick], ["closed at the bust price", busted(path.at(-1)), e.payout === 0]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);
process.exit(failures ? 1 : 0);
