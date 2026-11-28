// Proves that every reference case of Shuffle Keno reproduces, the seed commitment included. Run: node shuffle/audits/keno/02-rng/verify.mjs
import { existsSync, readFileSync } from "node:fs";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { PAYOUTS, hits, multiplier, result } from "../../../provably-fair/keno.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sorted = (list) => [...list].sort((a, b) => a - b);

// Every reference case must reproduce: the values and the ten numbers in the order drawn where the source states
// them, the seed commitment, and for the bets of the session the numbers Shuffle sent, the board, the risk and the
// multiplier on the bet record, the numbers Shuffle's verifier marks, the payout and the change of the balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  const checks = [];
  if (e.values) checks.push(["values", r.draws.map((d) => d.value), e.values]);
  if (e.drawn) checks.push(["numbers drawn", r.drawn, e.drawn]);
  if (e.drawnSorted) checks.push(["numbers drawn, sorted", sorted(r.drawn), e.drawnSorted]);
  if (e.drawnInVerifier) checks.push(["numbers in the verifier", sorted(r.drawn), e.drawnInVerifier]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.amount) {
    const hit = sorted(c.bet.picks.filter((n) => r.drawn.includes(n)));
    const paid = multiplier({ risk: c.bet.risk, picks: c.bet.picks.length }, hits(r.drawn, c.bet.picks));
    const payout = Number((c.amount * paid).toFixed(8));
    checks.push(["multiplier", paid, e.multiplier], ["multiplier in the action", paid, e.multiplierInAction], ["multiplier on the record", paid.toFixed(2), e.multiplierOnRecord.toFixed(2)]);
    checks.push(["risk on the record", c.bet.risk, e.riskOnRecord], ["picks on the record", c.bet.picks, e.pickedOnRecord], ["numbers drawn on the record", sorted(r.drawn), e.drawnOnRecord], ["hits on the record", hit, e.hitsOnRecord]);
    checks.push(["payout", payout, e.payout], ["payout sent", payout, e.payoutSent], ["balance change", Number((payout - c.amount).toFixed(8)), e.balanceChange]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
// The tables in the code must be the tables read from the game, each of which names its screenshot.
const payouts = read("../04-rtp-payouts/payouts.json");
if (!same(payouts.tables, PAYOUTS)) {
  failures += 1;
  console.log("FAIL  payouts.json tables differ from keno.mjs");
}
for (const s of payouts.screenshots) {
  if (!existsSync(new URL(`../${s.screenshot}`, import.meta.url))) {
    failures += 1;
    console.log(`FAIL  ${s.screenshot} is missing`);
  }
}
console.log(`reference cases   ${cases.length} cases and ${payouts.screenshots.length} tables, ${failures} failures`);

process.exit(failures ? 1 : 0);
