// Proves that every reference case of Shuffle Dice reproduces, the seed commitment included. Run: node shuffle/audits/dice/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { multiplier, result, wins } from "../../../provably-fair/dice.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));

// Every reference case must reproduce: the roll, the float where the source states it, the seed commitment, and
// for the bets of the session the raw HMAC value Shuffle sent, win or loss, the multiplier, the payout and the change
// of the balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { float, roll, digestHex } = result(c.serverSeed, c.clientSeed, c.nonce);
  const checks = [["roll", roll, c.expected.roll]];
  if (c.expected.rollShownInGame !== undefined) checks.push(["roll shown in the game", roll, c.expected.rollShownInGame]);
  if (c.expected.digest) checks.push(["digest", digestHex, c.expected.digest]);
  if (c.expected.float !== undefined) checks.push(["float", float, c.expected.float]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    const won = wins(roll, c.bet);
    checks.push(["win", won, c.expected.win]);
    if (c.expected.multiplier !== undefined) checks.push(["multiplier", won ? multiplier(c.bet) : 0, c.expected.multiplier]);
    if (c.expected.multiplierShownBeforeTheBet !== undefined) checks.push(["multiplier shown before the bet", multiplier(c.bet), c.expected.multiplierShownBeforeTheBet]);
    if (c.bet.amount !== undefined) {
      const payout = Number((c.bet.amount * (won ? multiplier(c.bet) : 0)).toFixed(8));
      checks.push(["payout", payout, c.expected.payout], ["payout sent", payout, c.expected.payoutSent], ["balance change", Number((payout - c.bet.amount).toFixed(8)), c.expected.balanceChange]);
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
