// Proves that every reference case of Shuffle Roulette reproduces, the seed commitment included. Run: node shuffle/audits/roulette/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { multiplier, result, wins } from "../../../provably-fair/roulette.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));

// Every reference case must reproduce: the pocket, the float where the source states it, the seed commitment,
// and for the bets of the session the raw HMAC value Shuffle sent, the multiplier over all chips of the round, the
// payout and the change of the balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { float, pocket, digestHex } = result(c.serverSeed, c.clientSeed, c.nonce);
  const checks = [["pocket", pocket, c.expected.pocket]];
  if (c.expected.digest) checks.push(["digest", digestHex, c.expected.digest]);
  if (c.expected.pocketInVerifier !== undefined) checks.push(["pocket in the verifier", pocket, c.expected.pocketInVerifier]);
  if (c.bets) {
    // A round can hold several bets. Each is paid on its own stake, and the multiplier of the round is the total
    // payout divided by the total stake.
    const payout = Number(c.bets.reduce((sum, bet) => sum + (wins(pocket, bet) ? bet.stake * multiplier(bet) : 0), 0).toFixed(8));
    const staked = Number(c.bets.reduce((sum, bet) => sum + bet.stake, 0).toFixed(8));
    checks.push(["stake", staked, c.amount], ["multiplier", payout / staked, c.expected.multiplier], ["multiplier on the record", (payout / staked).toFixed(2), c.expected.multiplierOnRecord.toFixed(2)]);
    checks.push(["payout", payout, c.expected.payout], ["payout sent", payout, c.expected.payoutSent], ["balance change", Number((payout - staked).toFixed(8)), c.expected.balanceChange]);
    checks.push(["chips on the record", c.bets.map((bet) => bet.field).sort().join(), c.expected.chipsOnRecord.map((x) => x.split(":")[0]).sort().join()]);
  }
  if (c.expected.float !== undefined) checks.push(["float", float, c.expected.float]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    const won = wins(pocket, c.bet);
    checks.push(["win", won, c.expected.win]);
    if (c.expected.multiplier !== undefined) checks.push(["multiplier", won ? multiplier(c.bet) : 0, c.expected.multiplier]);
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
