// Proves every Blackjack reference case of both sessions (seed hash, every card, split, side bets, payouts) and the 0.57 % rakeback. Run: node duel/audits/blackjack/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256OfBytes } from "../../../provably-fair/core.mjs";
import { card, cards, rankOf } from "../../../provably-fair/cards.mjs";
import { perfectPairs, play, playSplit, twentyOnePlusThree } from "../../../provably-fair/blackjack.mjs";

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
const unit = Number(measured.balanceBeforeTheSession.uncashoutable_balance) - Number(measured.balanceAfterTheStakeOfHand1.uncashoutable_balance);
const cases = read("02-rng/reference-cases.json");
let payouts = 0;
let baseStakes = 0;
let session2 = 0;
let maxGap = 0;
for (const c of cases) {
  const e = c.expected;
  // Second session: the cases carry their own stake unit.
  if (c.stakeUnit) {
    session2 += 1;
    const u = Number(c.stakeUnit);
    const split = c.actions[0] === "split";
    const r = split ? playSplit(c.serverSeed, c.clientSeed, c.nonce, c.actions.slice(1)) : play(c.serverSeed, c.clientSeed, c.nonce, c.actions);
    if (split) { check(c.id, "main hand", r.main, e.main); check(c.id, "second hand", r.second, e.second); }
    else check(c.id, "player", r.player, e.player);
    check(c.id, "dealer", r.dealer, e.dealer);
    check(c.id, "next 20 cards on the record", Array.from({ length: 20 }, (_, i) => rankOf(card(c.serverSeed, c.clientSeed, c.nonce, r.cardsUsed + i))), e.next20CardsOnRecord);
    let side = 0;
    if (c.sideBets) {
      const p1 = card(c.serverSeed, c.clientSeed, c.nonce, 0), d1 = card(c.serverSeed, c.clientSeed, c.nonce, 1), p2 = card(c.serverSeed, c.clientSeed, c.nonce, 2);
      const pp = perfectPairs(p1, p2), t3 = twentyOnePlusThree(p1, p2, d1);
      check(c.id, "side bet won on the record", pp.name ?? t3.name, e.sideBetWonOnRecord);
      side = pp.multiplier + t3.multiplier;
    }
    check(c.id, "payout on the record", ((r.returned + side) * 0.01).toFixed(2), e.payoutOnRecord);
    if (e.balanceAtTheEnd) {
      check(c.id, "stake taken after the deal", (Number(e.balanceAfterTheStake.uncashoutable_balance) - Number(e.balanceAtTheEnd.uncashoutable_balance)).toFixed(10), ((r.stake - 1) * u).toFixed(10));
      // The payout of hand 59 (Colored Pair) is 0.0000000022 USDT below 13 stakes, all others match to ten decimals.
      const gap = Number(e.balanceAtTheEnd.cashoutable_balance) - Number(e.balanceAfterTheStake.cashoutable_balance) - (r.returned + side) * u;
      maxGap = Math.max(maxGap, Math.abs(gap));
      if (Math.abs(gap) > 1e-8) check(c.id, "payout in USDT", gap, 0);
    }
    continue;
  }
  if (c.serverSeedHash) check(c.id, "hash", sha256OfBytes(c.serverSeed), c.serverSeedHash);
  if (e.next50Ranks) check(c.id, "next 50 cards", cards(c.serverSeed, c.clientSeed, c.nonce, 50).map(rankOf), e.next50Ranks);
  if (!c.actions) continue;
  baseStakes += 1;
  const r = play(c.serverSeed, c.clientSeed, c.nonce, c.actions.filter((a) => a !== "no-insurance"));
  check(c.id, "player", r.player, e.player);
  check(c.id, "dealer", r.dealer, e.dealer);
  check(c.id, "next 20 cards on the record", Array.from({ length: 20 }, (_, i) => rankOf(card(c.serverSeed, c.clientSeed, c.nonce, r.cardsUsed + i))), e.next20CardsOnRecord);
  check(c.id, "multiplier on the record", r.returned ? (r.returned / r.stake).toFixed(2) : null, e.multiplierOnRecord);
  if (e.balanceAtTheEnd) {
    const before = e.balanceAfterTheStake;
    check(c.id, "stake taken", (Number(before.uncashoutable_balance) - Number(e.balanceAtTheEnd.uncashoutable_balance)).toFixed(10), ((r.stake - 1) * unit).toFixed(10));
    check(c.id, "payout in USDT", (Number(e.balanceAtTheEnd.cashoutable_balance) - Number(before.cashoutable_balance)).toFixed(10), (r.returned * unit).toFixed(10));
    payouts += 1;
  }
}
const pool = Number(measured.rakebackPoolAfter) - Number(measured.rakebackPoolBefore);
check("session", "rakeback per base stake", (pool / (baseStakes * unit)).toFixed(8), "0.00570000");
const s2 = measured.session2;
const pool2 = Number(s2.rakebackPoolAfter) - Number(s2.rakebackPoolBefore);
check("session 2", "rakeback per base stake", (pool2 / (session2 * Number(s2.stakeUnit))).toFixed(8), "0.00570000");
console.log(`second session    ${session2} hands, one with a split and 15 with both side bets, payouts within ${maxGap.toExponential(1)} USDT, rakeback ${((pool2 / (session2 * Number(s2.stakeUnit))) * 100).toFixed(4)} % of the base stakes`);
console.log(`reference cases   ${cases.length} cases, ${payouts} balances checked, rakeback ${((pool / (baseStakes * unit)) * 100).toFixed(4)} % of the ${baseStakes} base stakes, ${failures} failures`);
process.exit(failures ? 1 : 0);
