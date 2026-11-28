// Proves that every reference case of Shuffle Baccarat reproduces, the seed commitment included. Run: node shuffle/audits/baccarat/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { floats, sha256Hex } from "../../../provably-fair/core.mjs";
import { isRed, rankOf, result, returns } from "../../../provably-fair/baccarat.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the cards, the seed commitment, and for the rounds of the session the cards
// and points of both hands and the outcome Shuffle sent, the points the game showed, the hands on the bet record, the
// multiplier over all bets of the round, the payout and the change of the balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const e = c.expected;
  const r = result(c.serverSeed, c.clientSeed, c.nonce);
  const checks = [];
  if (e.firstCards) checks.push(["first cards", floats(c.serverSeed, c.clientSeed, c.nonce, e.firstCards.length).map((f) => Math.floor(f * 52)), e.firstCards]);
  // Shuffle's verifier shows 52 cards in the order of the floats, each with its rank and a red or a black suit.
  if (e.cardsInVerifier) checks.push(["cards in the verifier", floats(c.serverSeed, c.clientSeed, c.nonce, 52).map((f) => Math.floor(f * 52)).map((card) => rankOf(card) + (isRed(card) ? "r" : "b")), e.cardsInVerifier]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bets) {
    // Every bet of a round is settled on its own stake against the same hands.
    const staked = Number(c.bets.reduce((sum, bet) => sum + bet.amount, 0).toFixed(8));
    const payout = Number(c.bets.reduce((sum, bet) => sum + bet.amount * returns(r, bet.type), 0).toFixed(8));
    const hand = (name, cards, points) => `${name} ${cards.map(rankOf).join(" ")} ${points}`;
    checks.push(["player cards", r.playerCards, e.playerCards], ["banker cards", r.bankerCards, e.bankerCards], ["points", [r.playerPoints, r.bankerPoints], [e.playerPoints, e.bankerPoints]], ["points shown", [r.playerPoints, r.bankerPoints], e.pointsShown], ["outcome", r.outcome, e.outcome]);
    checks.push(["stake", staked, c.amount], ["multiplier", (payout / staked).toFixed(10), e.multiplier.toFixed(10)], ["payout sent", payout, e.payoutSent], ["balance change", Number((payout - staked).toFixed(8)), Number((Number(e.balanceAfterTheBet) - Number(e.balanceBeforeTheBet)).toFixed(8))]);
    if (e.handsOnRecord !== undefined) {
      checks.push(["hands on the record", `${hand("PLAYER", r.playerCards, r.playerPoints)} ${hand("BANKER", r.bankerCards, r.bankerPoints)}`, e.handsOnRecord]);
      checks.push(["stake on the record", staked, e.stakeOnRecord], ["multiplier on the record", Math.floor((payout / staked) * 100 + 1e-9) / 100, e.multiplierOnRecord], ["payout on the record", payout === 0 ? -staked : payout, e.payoutOnRecord]);
    }
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);

process.exit(failures ? 1 : 0);
