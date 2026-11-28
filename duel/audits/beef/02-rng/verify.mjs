// Proves every Beef reference case (seed hash, death point, cash-out, multiplier, payout) and the 0.8 % rakeback. Run: node duel/audits/beef/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256OfBytes } from "../../../provably-fair/core.mjs";
import { deathStep } from "../../../provably-fair/beef.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
let failures = 0;
const check = (id, what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
};
const config = read("04-rtp-payouts/payout-tables.json");
const level = { easy: "1", medium: "2", hard: "3", extreme: "4" };
const table = (d, s) => Number(config.payoutTables[level[d]][s - 1]);
const measured = read("04-rtp-payouts/payouts.json").measured;
const cases = read("02-rng/reference-cases.json");
// The stake of one bet in USDT: what left the locked part of the balance with the first bet.
const unit = Number(measured.balanceBeforeTheSession.uncashoutable_balance) - Number(cases[0].expected.balanceAfterTheStake.uncashoutable_balance);
let payouts = 0;
let bets = 0;
for (const c of cases) {
  const e = c.expected;
  if (c.serverSeedHash) check(c.id, "hash", sha256OfBytes(c.serverSeed), c.serverSeedHash);
  const dp = deathStep(c.serverSeed, c.clientSeed, c.nonce, c.difficulty);
  check(c.id, "death point", dp, e.deathPointStep);
  if (e.stepsTaken === undefined) continue;
  bets += 1;
  const survived = dp > e.stepsTaken;
  check(c.id, "cashed out", survived, e.cashedOut);
  const m = survived ? table(c.difficulty, e.stepsTaken) : 0;
  check(c.id, "multiplier on the record", m.toFixed(2), e.multiplierOnRecord);
  if (e.balanceAfterCashout) {
    check(c.id, "payout in USDT", (Number(e.balanceAfterCashout.cashoutable_balance) - Number(e.balanceAfterTheStake.cashoutable_balance)).toFixed(10), (m * unit).toFixed(10));
    payouts += 1;
  }
}
const pool = Number(measured.rakebackPoolAfter) - Number(measured.rakebackPoolBefore);
check("session", "rakeback per stake", (pool / (bets * unit)).toFixed(8), "0.00800000");
console.log(`reference cases   ${cases.length} cases, ${payouts} payouts checked against the balance, rakeback ${((pool / (bets * unit)) * 100).toFixed(4)} %, ${failures} failures`);
process.exit(failures ? 1 : 0);
