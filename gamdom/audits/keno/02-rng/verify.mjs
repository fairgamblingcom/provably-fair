// Proves the seed commitment, reproduces every draw, multiplier, payout and wallet of the session, and checks the 40 payout rows read from the game. Usage: node gamdom/audits/keno/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { TABLES, hits, payoutUnits, result } from "../../../provably-fair/keno.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
let failures = 0;
const check = (id, what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
};
const cases = read("02-rng/reference-cases.json");
let wallet = null;
for (const c of cases) {
  const { drawn } = result(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  check(c.id, "drawn", drawn, e.drawn);
  if (c.serverSeedHash) check(c.id, "hash", sha256Hex(c.serverSeed), c.serverSeedHash);
  if (!c.bet) continue;
  const m = TABLES[c.bet.risk][c.bet.numbers.length][hits(c.bet.numbers, drawn)];
  const paid = payoutUnits(c.bet.betInUnit, m);
  check(c.id, "multiplier", m, e.multiplier);
  check(c.id, "payout in coins", paid.winCoins, e.winCoins);
  check(c.id, "payout", paid.winInUnit, e.winInUnit);
  if (wallet !== null) check(c.id, "wallet", wallet + paid.winInUnit - c.bet.betInUnit, e.walletAfterInUnits);
  wallet = e.walletAfterInUnits;
}
// The payout rows the game shows must be the tables in the code.
for (const r of read("04-rtp-payouts/payouts.json").rowsReadFromTheGame) check(`row ${r.risk} ${r.picked}`, "multipliers", r.multipliers.map((m) => Number(m.replace(/x$/, ""))), TABLES[r.risk][r.picked]);
console.log(`reference cases   ${cases.length} cases and 40 rows, ${failures} failures`);
process.exit(failures ? 1 : 0);
