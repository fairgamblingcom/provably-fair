// Proves that every reference case of Shuffle Plinko reproduces, the seed commitment included. Run: node shuffle/audits/plinko/02-rng/verify.mjs
import { existsSync, readFileSync } from "node:fs";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { PAYOUTS, multiplier, result } from "../../../provably-fair/plinko.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the floats where the source states them, the direction of the ball at every
// row, the bucket, the seed commitment, and for the bets of the session the multiplier Shuffle sent, the multiplier,
// the risk and the rows on the bet record, the multiplier in Shuffle's verifier, the payout and the change of the
// balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce, c.bet);
  const e = c.expected;
  const paid = c.bet.risk ? multiplier(c.bet, r.bucket) : undefined;
  const checks = [];
  if (e.floats) checks.push(["floats", r.floats, e.floats]);
  if (e.path) checks.push(["path", r.path, e.path]);
  if (e.bucket !== undefined) checks.push(["bucket", r.bucket, e.bucket]);
  if (e.multiplier !== undefined) checks.push(["multiplier", paid, e.multiplier]);
  if (e.multiplierInVerifier !== undefined) checks.push(["multiplier in the verifier", paid, e.multiplierInVerifier]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.amount) {
    const payout = Number((c.amount * paid).toFixed(8));
    checks.push(["multiplier in the action", paid, e.multiplierInAction], ["multiplier on the record", paid.toFixed(2), e.multiplierOnRecord.toFixed(2)], ["multiplier on the board of the record", paid, e.multiplierOnBoardOfRecord]);
    checks.push(["risk on the record", c.bet.risk, e.riskOnRecord], ["rows on the record", c.bet.rows, e.rowsOnRecord]);
    checks.push(["payout on the record", payout, e.payoutOnRecord], ["payout sent", payout, e.payoutSent], ["balance change", Number((payout - c.amount).toFixed(8)), e.balanceChange]);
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
  console.log("FAIL  payouts.json tables differ from plinko.mjs");
}
for (const s of payouts.screenshots) {
  if (!existsSync(new URL(`../${s.screenshot}`, import.meta.url))) {
    failures += 1;
    console.log(`FAIL  ${s.screenshot} is missing`);
  }
}
console.log(`reference cases   ${cases.length} cases and ${payouts.screenshots.length} tables, ${failures} failures`);

process.exit(failures ? 1 : 0);
