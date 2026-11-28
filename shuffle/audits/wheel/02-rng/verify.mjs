// Proves that every reference case of Shuffle Wheel reproduces, the seed commitment included. Run: node shuffle/audits/wheel/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { MULTIPLIERS, RISKS, SEGMENTS, result } from "../../../provably-fair/wheel.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));

// Every reference case must reproduce: the segment and the float where the source states them, the seed
// commitment, and the multiplier where the bet names a risk. For the bets of the session also the raw HMAC value
// Shuffle sent, the setting and the multiplier on the bet record, the multiplier in Shuffle's verifier, the payout
// and the change of the balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce, c.bet);
  const e = c.expected;
  const checks = [];
  if (e.segment !== undefined) checks.push(["segment", r.segment, e.segment]);
  if (e.float !== undefined) checks.push(["float", r.float, e.float]);
  if (e.multiplier !== undefined) checks.push(["multiplier", r.multiplier, e.multiplier]);
  if (e.digest) checks.push(["digest", r.digestHex, e.digest]);
  if (e.multiplierInVerifier !== undefined) checks.push(["multiplier in the verifier", r.multiplier, e.multiplierInVerifier]);
  if (c.amount) {
    const payout = Number((c.amount * r.multiplier).toFixed(8));
    const listed = [...new Set(MULTIPLIERS[c.bet.segments][c.bet.risk])].sort((a, b) => a - b);
    checks.push(["multiplier on the record", r.multiplier.toFixed(2), e.multiplierOnRecord.toFixed(2)], ["multiplier on the wheel", r.multiplier, e.multiplierOnWheel]);
    checks.push(["multipliers listed on the record", listed, e.multipliersListed], ["risk on the record", c.bet.risk, e.riskOnRecord], ["segments on the record", c.bet.segments, e.segmentsOnRecord]);
    checks.push(["payout", payout, e.payout], ["payout sent", payout, e.payoutSent], ["balance change", Number((payout - c.amount).toFixed(8)), e.balanceChange]);
  }
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (checks.length === 0) checks.push(["expected", "nothing to compare", "segment, float or multiplier"]);
  for (const [what, got, want] of checks) {
    if (String(got) !== String(want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${got}, want ${want}`);
    }
  }
}

// What the game states for every multiplier of every setting, at a bet amount of 0.1, must follow from the tables:
// the same multipliers, a chance of the number of segments with that multiplier divided by all segments, and a
// profit of the bet amount times the multiplier minus the bet amount. For 0.00x the game states a profit of 0.
const stated = read("../04-rtp-payouts/game-chances.json").multipliers;
for (const s of SEGMENTS) {
  for (const risk of RISKS) {
    const table = MULTIPLIERS[s][risk];
    const rows = stated.filter((x) => x.segments === s && x.risk === risk);
    const want = [...new Set(table)].sort((a, b) => a - b).map((m) => {
      const count = table.filter((v) => v === m).length;
      return [m, ((count / s) * 100).toFixed(4), (m > 0 ? 0.1 * m - 0.1 : 0).toFixed(8)].join(" ");
    });
    const got = rows.map((x) => [x.multiplier, x.chancePercent, x.profitAtBet01].join(" "));
    if (String(got) !== String(want)) {
      failures += 1;
      console.log(`FAIL  stated chances ${risk} ${s}: the game states ${got.join(" | ")}, the table gives ${want.join(" | ")}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases and ${stated.length} stated multipliers, ${failures} failures`);

process.exit(failures ? 1 : 0);
