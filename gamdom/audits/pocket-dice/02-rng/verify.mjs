// Proves the seed commitment and reproduces every pair of dice, multiplier, payout and wallet of the session. Usage: node gamdom/audits/pocket-dice/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { multiplier, payoutUnits, result, wins } from "../../../provably-fair/pocket-dice.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
let failures = 0;
const check = (id, what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
};
let wallet = null;
const cases = read("02-rng/reference-cases.json");
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  check(c.id, "dice", r.dice, e.dice);
  if (e.riskRolls) check(c.id, "risk rolls", r.riskRolls, e.riskRolls);
  if (c.serverSeedHash) check(c.id, "hash", sha256Hex(c.serverSeed), c.serverSeedHash);
  if (!c.bet) continue;
  const s = { direction: c.bet.direction, target: c.bet.target };
  const won = wins(r.total, s);
  const paid = won ? payoutUnits(c.bet.betInUnit, multiplier(s)) : { winCoins: 0, winInUnit: 0 };
  check(c.id, "multiplier shown", multiplier(s).toFixed(2), c.bet.multiplierShown);
  check(c.id, "multiplier", won ? multiplier(s) : 0, e.multiplier);
  check(c.id, "payout in coins", paid.winCoins, e.winCoins);
  check(c.id, "payout", paid.winInUnit, e.winInUnit);
  if (wallet !== null) check(c.id, "wallet", wallet + paid.winInUnit - c.bet.betInUnit, e.walletAfterInUnits);
  wallet = e.walletAfterInUnits;
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);
process.exit(failures ? 1 : 0);
