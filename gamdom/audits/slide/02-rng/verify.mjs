// Proves the seed commitment and reproduces every result, win, payout and wallet of the session. Usage: node gamdom/audits/slide/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { payoutUnits, result, wins } from "../../../provably-fair/slide.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));

// Every reference case must reproduce: the result the server sent or the verifier showed, the seed commitment,
// and for the bets of the session win or loss, the payout in coins and in units, and the wallet after the bet.
const cases = read("02-rng/reference-cases.json");
let failures = 0;
let wallet = null;
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  const checks = [];
  if (e.multiplier !== undefined) checks.push(["result", r.multiplier, e.multiplier]);
  if (e.multiplierShownCutToTwoDecimals) checks.push(["result shown", (Math.floor(r.multiplier * 100) / 100).toFixed(2), e.multiplierShownCutToTwoDecimals]);
  if (e.step !== undefined) checks.push(["40-bit step used", r.step, e.step], ["num", r.num, e.num]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    const won = wins(r.multiplier, c.bet.target);
    const paid = won ? payoutUnits(c.bet.betInUnit, c.bet.target) : { winCoins: 0, winInUnit: 0 };
    if (e.win !== undefined) checks.push(["win", won, e.win], ["payout in coins", paid.winCoins, e.winCoins], ["payout", paid.winInUnit, e.winInUnit]);
    if (wallet !== null) checks.push(["wallet", wallet + paid.winInUnit - c.bet.betInUnit, e.walletAfterInUnits]);
    wallet = e.walletAfterInUnits;
  }
  for (const [what, got, want] of checks) {
    if (String(got) !== String(want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${got}, want ${want}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);
process.exit(failures ? 1 : 0);
