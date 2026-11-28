// Proves the seed commitment and reproduces every mine field, pick, multiplier, payout and wallet of the session. Usage: node gamdom/audits/mines/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { multiplier, payoutUnits, result } from "../../../provably-fair/mines.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));

// Every reference case must reproduce: the mines the server revealed at the end of the round, safe or not for every
// pick, the multiplier the server sent after every safe pick, the payout in coins and in units and the wallet.
const cases = read("02-rng/reference-cases.json");
let failures = 0;
let wallet = null;
const check = (id, what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
};
for (const c of cases) {
  const { mines } = result(c.serverSeed, c.clientSeed, c.nonce, c.minesCount);
  const e = c.expected;
  if (c.serverSeedHash) check(c.id, "hash", sha256Hex(c.serverSeed), c.serverSeedHash);
  if (e.mines) check(c.id, "mines", mines, e.mines);
  if (!c.picks) continue;
  let safe = 0;
  for (const p of c.picks) {
    if (mines.includes(p)) break;
    safe += 1;
  }
  check(c.id, "safe picks", safe, e.safePicks);
  check(c.id, "multipliers sent", c.picks.slice(0, safe).map((_, i) => multiplier(c.minesCount, i + 1)), e.multipliers);
  const won = safe === c.picks.length;
  const paid = won ? payoutUnits(c.betInUnit, multiplier(c.minesCount, safe)) : { winCoins: 0, winInUnit: 0 };
  check(c.id, "payout in coins", paid.winCoins, e.winCoins);
  check(c.id, "payout", paid.winInUnit, e.winInUnit);
  // The wallet the server sends when a round starts is the wallet after the stake. It must be the one of the round
  // before plus that round's payout minus this stake. The wallet in the answers to the picks is not used: it jumps.
  if (wallet !== null) check(c.id, "wallet after the stake", wallet - c.betInUnit, e.walletAfterTheStakeInUnits);
  wallet = e.walletAfterTheStakeInUnits + paid.winInUnit;
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);
process.exit(failures ? 1 : 0);
