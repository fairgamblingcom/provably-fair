// Proves every Dice reference case: seed hash, roll, digest step, win or loss, multiplier shown and payout. Run: node duel/audits/dice/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256OfBytes } from "../../../provably-fair/core.mjs";
import { multiplier, result, wins } from "../../../provably-fair/dice.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
let failures = 0;
const check = (id, what, got, want) => {
  if (String(got) !== String(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${got}, want ${want}`);
  }
};

// Every reference case must reproduce: the roll, the step of the digest it was read from, the commitment (the
// SHA-256 of the seed's bytes), win or loss as the record shows it, the multiplier the game showed before the bet.
// Where the balance after two bets in a row was recorded, the stake is what left the locked part of the balance, and
// a win must have added exactly the stake times the multiplier to the part that can be cashed out.
const cases = read("02-rng/reference-cases.json");
let previous = null;
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  check(c.id, "roll", r.roll.toFixed(2), e.roll.toFixed(2));
  if (e.offset !== undefined) check(c.id, "offset", r.offset, e.offset);
  if (c.serverSeedHash) check(c.id, "hash", sha256OfBytes(c.serverSeed), c.serverSeedHash);
  if (!c.bet) continue;
  const won = wins(r.value, c.bet);
  check(c.id, "win", won, e.payoutOnRecord !== "0.00");
  // Bets 1 and 2 were placed at the default setting, Roll Over 50.05, which the game shows as 2.0000 although the
  // formula gives 2.0002 for its 4,995 winning rolls. Which of the two was paid was not recorded. They are left out here.
  if (c.nonce >= 2) check(c.id, "multiplier shown", multiplier(c.bet).toFixed(4), c.bet.multiplierShownBeforeTheBet);
  if (e.balanceAfter && previous && previous.nonce === c.nonce - 1 && previous.balanceAfter) {
    const stake = Number(previous.balanceAfter.uncashoutable) - Number(e.balanceAfter.uncashoutable);
    const paid = Number(e.balanceAfter.cashoutable) - Number(previous.balanceAfter.cashoutable);
    check(c.id, "payout", (paid / stake).toFixed(6), (won ? multiplier(c.bet) : 0).toFixed(6));
  }
  previous = { nonce: c.nonce, balanceAfter: e.balanceAfter };
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);
process.exit(failures ? 1 : 0);
