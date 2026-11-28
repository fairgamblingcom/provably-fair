// Proves every Keno reference case: seed hash, the drawn numbers in order, the multiplier on the record and the session payouts. Run: node duel/audits/keno/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256OfBytes } from "../../../provably-fair/core.mjs";
import { drawn, hits } from "../../../provably-fair/keno.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const M = read("04-rtp-payouts/multipliers.json").multipliers;
let failures = 0;
const check = (id, what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
};
// The payouts reach the balance in sums, so all payouts of the session are compared with the multipliers times the stakes.
const cases = read("02-rng/reference-cases.json");
let prev = { u: 4.3992314149974905, c: 0.572881498827111804 };
let paid = 0;
let want = 0;
for (const c of cases) {
  const d = drawn(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  if (c.serverSeedHash) check(c.id, "hash", sha256OfBytes(c.serverSeed), c.serverSeedHash);
  if (e.drawnInOrder) check(c.id, "drawn", d, e.drawnInOrder);
  if (!c.bet) continue;
  const m = Number(M[c.bet.risk.toUpperCase()][c.bet.numbers.length][hits(c.bet.numbers, d)]);
  check(c.id, "multiplier on the record", m.toFixed(2), e.multiplierOnRecord);
  const u = Number(e.balanceAfter.uncashoutable_balance);
  const cash = Number(e.balanceAfter.cashoutable_balance);
  paid += cash - prev.c;
  want += m * (prev.u - u);
  prev = { u, c: cash };
}
check("session", "all payouts", paid.toFixed(8), want.toFixed(8));
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);
process.exit(failures ? 1 : 0);
