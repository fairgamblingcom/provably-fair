// Proves the seed commitment and reproduces every card, result, stake and payout of the session. Usage: node rainbet/audits/blackjack/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { shoe } from "../../../provably-fair/blackjack.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const value = (card) => (card[0] === "A" ? 1 : "TJQK".includes(card[0]) ? 10 : Number(card[0]));
const total = (cards) => { const t = cards.reduce((a, c) => a + value(c), 0); const soft = cards.some((c) => c[0] === "A") && t + 10 <= 21; return { t: soft ? t + 10 : t, soft }; };
const natural = (cards) => cards.length === 2 && total(cards).t === 21;

// Deal order: card 1 player, 2 dealer up, 3 player, 4 dealer hole, then the player's hits and doubles in order, then
// the dealer's draws. The dealer stands on every 17 and draws only if the player's hand is not bust. A hand stops at 21.
function playHand(cards, actions) {
  const player = [cards[0], cards[2]], dealer = [cards[1], cards[3]];
  let k = 4, doubled = false;
  const dealerNatural = natural(dealer);
  if (!dealerNatural && !natural(player)) {
    for (const a of actions) {
      if (total(player).t >= 21 || a === "Stand") break;
      player.push(cards[k++]);
      if (a === "Double") { doubled = true; break; }
    }
    if (total(player).t <= 21) while (total(dealer).t < 17) dealer.push(cards[k++]);
  }
  const p = total(player).t, d = total(dealer).t;
  const result = natural(player) && !dealerNatural ? "blackjack" : dealerNatural && !natural(player) ? "lose" : p > 21 ? "lose" : d > 21 || p > d ? "win" : p === d ? "push" : "lose";
  const stake = doubled ? 0.2 : 0.1;
  const payout = result === "blackjack" ? 0.25 : result === "win" ? 2 * stake : result === "push" ? stake : 0;
  return { player, dealer, result, doubled, stake: Math.round(stake * 100) / 100, payout: Math.round(payout * 100) / 100, cardsUsed: k };
}

// Reference cases: the seed commitment, every card dealt, the result, the stake and the payout. The verifier cases
// check the first ten cards of the shoe.
const cases = read("02-rng/reference-cases.json");
let failures = 0, mostCards = 0;
for (const c of cases) {
  const cards = shoe(c.serverSeed, c.clientSeed, c.nonce, 16);
  const e = c.expected;
  const checks = [];
  if (e.firstRanks) checks.push(["first ranks", cards.slice(0, 10).map((x) => x[0]), e.firstRanks]);
  else {
    const h = playHand(cards, c.actions);
    mostCards = Math.max(mostCards, h.cardsUsed);
    if (e.playerRanks) checks.push(["player ranks", h.player.map((x) => x[0]), e.playerRanks], ["dealer ranks", h.dealer.map((x) => x[0]), e.dealerRanks], ["start cards", { player: h.player.slice(0, 2), dealerUp: h.dealer[0] }, e.startCards]);
    else checks.push(["player cards", h.player, e.playerCards], ["dealer cards", h.dealer, e.dealerCards], ["doubled", h.doubled, e.doubled]);
    checks.push(["result", h.result, e.result], ["stake", h.stake, e.stake], ["payout", h.payout, e.payout]);
  }
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures; the session used at most ${mostCards} cards per hand`);

if (failures) process.exit(1);
