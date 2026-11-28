// Proves the seed commitment and reproduces every roll, win, payout and wallet of the session. Usage: node gamdom/audits/dice/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { payoutUnits, result, wins } from "../../../provably-fair/dice.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));

// Every reference case must reproduce: the roll the server sent, the roll the game or the verifier showed, the
// seed commitment, and for the bets of the session win or loss and the payout in units of 0.000001. The wallet the
// server sent after a bet must have moved by the payout minus the stake since the bet before.
const cases = read("02-rng/reference-cases.json");
let failures = 0;
let wallet = null;
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  const checks = [["roll", r.rollResult, e.rollResult]];
  if (e.step !== undefined) checks.push(["40-bit step used", r.step, e.step]);
  if (e.rollShown !== undefined) checks.push(["roll shown in the game", (Math.floor(r.rollResult / 1e5) / 100).toFixed(2), e.rollShown]);
  if (e.rollShownInVerifier !== undefined) checks.push(["roll shown in the verifier", String(r.rollResult / 1e7), e.rollShownInVerifier]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    const won = wins(r.rollResult, c.bet);
    const paid = won ? payoutUnits(c.bet.betInUnit, c.bet) : 0;
    checks.push(["win", won, e.win], ["payout", paid, e.winInUnit]);
    if (e.walletAfterInUnits !== undefined) {
      if (wallet !== null) checks.push(["wallet", wallet + paid - c.bet.betInUnit, e.walletAfterInUnits]);
      wallet = e.walletAfterInUnits;
    }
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
