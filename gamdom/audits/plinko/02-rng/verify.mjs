// Proves the seed commitment, reproduces every bucket, multiplier, payout and wallet of the session, and checks the 27 tables read from the game. Usage: node gamdom/audits/plinko/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { TABLES, payoutUnits, result } from "../../../provably-fair/plinko.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));

const cases = read("02-rng/reference-cases.json");
let failures = 0;
let wallet = null;
const check = (id, what, got, want) => {
  if (String(got) !== String(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${got}, want ${want}`);
  }
};
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce, c.bet);
  const e = c.expected;
  check(c.id, "bucket", r.bucket, e.bucket);
  check(c.id, "multiplier", r.multiplier, e.multiplier);
  if (e.step !== undefined) check(c.id, "40-bit step used", r.step, e.step), check(c.id, "number", r.number, e.number);
  if (c.serverSeedHash) check(c.id, "hash", sha256Hex(c.serverSeed), c.serverSeedHash);
  if (e.winInUnit !== undefined) {
    const paid = payoutUnits(c.bet.betInUnit, r.multiplier);
    check(c.id, "payout", paid, e.winInUnit);
    if (wallet !== null) check(c.id, "wallet", wallet + paid - c.bet.betInUnit, e.walletAfterInUnits);
    wallet = e.walletAfterInUnits;
  }
}
// The tables the game shows must be the tables in the code. The game writes 1000 as "1k".
for (const t of read("04-rtp-payouts/payouts.json").tablesReadFromTheGame) {
  const shown = t.multipliers.map((m) => (m === "1k" ? 1000 : Number(m)));
  check(`table ${t.risk} ${t.rows}`, "multipliers", JSON.stringify(shown), JSON.stringify(TABLES[t.risk][t.rows]));
}
console.log(`reference cases   ${cases.length} cases and 27 tables, ${failures} failures`);
process.exit(failures ? 1 : 0);
