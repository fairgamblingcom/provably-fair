// Proves that every reference case of Shuffle Blackjack reproduces, the seed commitment included. Run: node shuffle/audits/blackjack/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { floats, sha256Hex } from "../../../provably-fair/core.mjs";
import { PERFECT_PAIRS, TWENTY_ONE_PLUS_THREE, cards, isRed, play, rankOf, sideBets, total } from "../../../provably-fair/blackjack.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the cards, the seed commitment, and for the hands of the session the
// cards of every hand and of the dealer, the outcome, the result of both side bets (Shuffle sends it also when no side
// bet is placed), the stake, the payout, the multiplier on the bet record and the change of the balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const e = c.expected;
  const checks = [];
  if (e.firstCards) checks.push(["first cards", floats(c.serverSeed, c.clientSeed, c.nonce, 5).map((f) => Math.floor(f * 52)), e.firstCards]);
  if (e.cardsInVerifier) checks.push(["cards in the verifier", cards(c.serverSeed, c.clientSeed, c.nonce).map((x) => rankOf(x) + (isRed(x) ? "r" : "b")), e.cardsInVerifier]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    const deck = cards(c.serverSeed, c.clientSeed, c.nonce);
    const r = play(deck, c.bet.actions);
    const s = sideBets(deck[1], [deck[0], deck[2]]);
    const side = (s.perfectPair ? c.bet.perfectPairs * PERFECT_PAIRS[s.perfectPair] : 0) + (s.twentyOnePlusThree ? c.bet.twentyOnePlusThree * TWENTY_ONE_PLUS_THREE[s.twentyOnePlusThree] : 0);
    const stake = Number((r.stake * c.bet.main + c.bet.perfectPairs + c.bet.twentyOnePlusThree).toFixed(8));
    const payout = Number((r.returned * c.bet.main + side).toFixed(8));
    checks.push(["player hand", r.hands[0].cards, e.playerHand], ["split hand", r.hands[1]?.cards ?? [], e.splitHand], ["dealer hand", r.dealer, e.dealerHand]);
    checks.push(["outcome", r.hands[0].outcome, e.mainOutcome], ["split outcome", r.hands[1]?.outcome ?? "NONE", e.splitOutcome]);
    checks.push(["perfect pairs", s.perfectPair, e.perfectPairResult], ["21 + 3", s.twentyOnePlusThree, e.twentyOnePlusThreeResult]);
    checks.push(["stake", stake, e.stakeSent], ["payout", payout, e.payoutSent], ["multiplier on the record", Math.floor((payout / stake) * 100 + 1e-9) / 100, e.multiplierOnRecord]);
    checks.push(["dealer total on the record", String(total(r.dealer)), e.dealerOnRecord.split(" ")[0]]);
    checks.push(["balance change", Number((payout - stake).toFixed(8)), Number((Number(e.balanceAfterTheHand) - Number(e.balanceBeforeTheHand)).toFixed(8))]);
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
