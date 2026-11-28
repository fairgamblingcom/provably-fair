// Proves every Plinko reference case (seed hash, bucket, multiplier, session payouts) and that the 27 boards shown are the payout tables. Run: node duel/audits/plinko/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256OfBytes } from "../../../provably-fair/core.mjs";
import { result } from "../../../provably-fair/plinko.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const TABLES = read("04-rtp-payouts/payout-tables.json").payout_tables;
let failures = 0;
const check = (id, what, got, want) => {
  if (String(got) !== String(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${got}, want ${want}`);
  }
};
// The bucket, the multiplier on the record (the table value, two decimals) and, from the balances, the payout. The
// payout of a bet reaches the balance a bet late at times, so the payouts are summed and compared with the stakes.
const cases = read("02-rng/reference-cases.json");
let prev = { u: 4.5494221572401375, c: 0.422341259623324158 };
let paidSum = 0;
let wantSum = 0;
for (const c of cases) {
  const { bucket } = result(c.serverSeed, c.clientSeed, c.nonce, c.bet.rows);
  const e = c.expected;
  if (c.serverSeedHash) check(c.id, "hash", sha256OfBytes(c.serverSeed), c.serverSeedHash);
  if (e.bucketShownByTheVerifier !== undefined) check(c.id, "bucket", bucket + 1, e.bucketShownByTheVerifier);
  if (e.bucketOnRecord === undefined) continue;
  check(c.id, "bucket", bucket + 1, e.bucketOnRecord);
  const m = Number(TABLES[c.bet.rows][c.bet.risk][bucket]);
  check(c.id, "multiplier on the record", m.toFixed(2), e.multiplierOnRecord);
  const u = Number(e.balanceAfter.uncashoutable_balance);
  const cash = Number(e.balanceAfter.cashoutable_balance);
  const stake = prev.u - u;
  paidSum += cash - prev.c;
  wantSum += m * stake;
  prev = { u, c: cash };
}
check("session", "all payouts", paidSum.toFixed(8), wantSum.toFixed(8));
// The boards the game shows are the tables rounded for display.
for (const s of read("04-rtp-payouts/payouts.json").tablesShownOnTheBoard) {
  const exact = TABLES[s.rows][s.risk].map(Number);
  s.multipliers.forEach((label, k) => {
    const shown = Number(label.replace(/x$/, "").replace("k", "e3"));
    if (Math.abs(shown - exact[k]) / exact[k] > 0.05) check(`board ${s.risk} ${s.rows}`, `bucket ${k}`, label, exact[k]);
  });
}
console.log(`reference cases   ${cases.length} cases and 27 boards, ${failures} failures`);
process.exit(failures ? 1 : 0);
