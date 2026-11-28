// Proves every Limbo reference case: seed hash, the verifier's roll, the result shown and on the record, win or loss and payout. Run: node duel/audits/limbo/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256OfBytes } from "../../../provably-fair/core.mjs";
import { result, wins } from "../../../provably-fair/limbo.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
let failures = 0;
const check = (id, what, got, want) => {
  if (String(got) !== String(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${got}, want ${want}`);
  }
};
// Every case: the roll the verifier shows, the result the game and the record show, win or loss, and from the
// balances in a row the payout: the target times the stake that left the locked part of the balance.
const cases = read("02-rng/reference-cases.json");
let previous = null;
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  if (e.roll !== undefined) check(c.id, "roll", r.roll, e.roll);
  if (c.serverSeedHash) check(c.id, "hash", sha256OfBytes(c.serverSeed), c.serverSeedHash);
  if (!c.bet) continue;
  check(c.id, "result shown", r.shown, e.resultShown);
  check(c.id, "result on the record", r.shown, e.resultOnRecord);
  const won = wins(r.after, c.bet.target);
  check(c.id, "win", won, e.win);
  if (previous) {
    const stake = Number(previous.uncashoutable_balance) - Number(e.balanceAfter.uncashoutable_balance);
    const paid = Number(e.balanceAfter.cashoutable_balance) - Number(previous.cashoutable_balance);
    check(c.id, "payout", (paid / stake).toFixed(6), (won ? c.bet.target : 0).toFixed(6));
  }
  previous = e.balanceAfter;
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);
process.exit(failures ? 1 : 0);
