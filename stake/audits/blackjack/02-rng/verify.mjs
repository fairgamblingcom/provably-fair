// Stake Blackjack, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/blackjack/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { play, result } from "../../../provably-fair/blackjack.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const SHOWN = { win: "win", blackjack: "win", lose: "lose", push: "draw" };

// Every reference case must reproduce: the seed commitment, the cards in the order they are drawn where Stake's
// calculation page shows them, and for every hand of the session the cards of the dealer and of every hand of the
// player after the decisions made, the result of every hand, the stake, the payout and the change of the balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const round = result(c.serverSeed, c.clientSeed, c.nonce, 24);
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.expected.cards) checks.push(["cards", round.cards.slice(0, c.expected.cards.length), c.expected.cards]);
  if (c.bet) {
    const game = play(round.indexes, c.bet.actions, { insurance: c.bet.insurance });
    const stake = Number((c.bet.amount * game.staked).toFixed(8));
    const payout = Number((c.bet.amount * game.paid).toFixed(8));
    checks.push(["dealer", game.dealer.holeShown ? game.dealer.cards : game.dealer.cards.slice(0, 1), c.expected.dealerShown]);
    checks.push(["hands", game.hands.map((h) => ({ cards: h.cards, result: SHOWN[h.outcome] })), c.expected.hands]);
    checks.push(["stake", stake, c.expected.stake]);
    checks.push(["payout", payout, c.expected.payout]);
    if (c.expected.balanceChange !== undefined) checks.push(["balance change", Number((payout - stake).toFixed(8)), c.expected.balanceChange]);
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
