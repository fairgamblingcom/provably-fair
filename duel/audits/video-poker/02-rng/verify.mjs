// Proves every Video Poker reference case (seed hash, the dealt and final hands, multiplier, payout) and the 0.1 % rakeback. Run: node duel/audits/video-poker/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256OfBytes } from "../../../provably-fair/core.mjs";
import { rankOf } from "../../../provably-fair/cards.mjs";
import { PAYS, category, deck, play } from "../../../provably-fair/video-poker.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
let failures = 0;
const check = (id, what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
};

const measured = read("04-rtp-payouts/payouts.json").measured;
const cases = read("02-rng/reference-cases.json");
const first = cases[0].expected.balanceAfterTheStake;
// The stake of one hand in USDT: what left the locked part of the balance with the first hand.
const unit = Number(measured.balanceBeforeTheSession.uncashoutable_balance) - Number(first.uncashoutable_balance);
let payouts = 0;
let hands = 0;
for (const c of cases) {
  const e = c.expected;
  if (c.serverSeedHash) check(c.id, "hash", sha256OfBytes(c.serverSeed), c.serverSeedHash);
  const d = deck(c.serverSeed, c.clientSeed, c.nonce);
  if (e.initialRanks) {
    check(c.id, "first five cards", d.slice(0, 5).map(rankOf), e.initialRanks);
    check(c.id, "next five cards", d.slice(5, 10).map(rankOf), e.nextFiveRanks);
  }
  if (!c.hold) continue;
  hands += 1;
  const r = play(c.serverSeed, c.clientSeed, c.nonce, c.hold);
  check(c.id, "dealt", r.dealt, e.dealt);
  check(c.id, "final", r.final, e.final);
  const won = category(r.final);
  const m = won ? PAYS[won] : 0;
  check(c.id, "multiplier on the record", m ? m.toFixed(2) : null, e.multiplierOnRecord);
  if (e.balanceAfterTheDraw) {
    check(c.id, "payout in USDT", (Number(e.balanceAfterTheDraw.cashoutable_balance) - Number(e.balanceAfterTheStake.cashoutable_balance)).toFixed(10), (m * unit).toFixed(10));
    payouts += 1;
  }
}
const pool = Number(measured.rakebackPoolAfter) - Number(measured.rakebackPoolBefore);
check("session", "rakeback per stake", (pool / (hands * unit)).toFixed(8), "0.00100000");
console.log(`reference cases   ${cases.length} cases, ${payouts} payouts checked against the balance, rakeback ${((pool / (hands * unit)) * 100).toFixed(4)} %, ${failures} failures`);
process.exit(failures ? 1 : 0);
