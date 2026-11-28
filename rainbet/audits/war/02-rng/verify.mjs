// Proves the seed commitment and reproduces every card, outcome and payout of the session. Usage: node rainbet/audits/war/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { result } from "../../../provably-fair/war.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const rank = (card) => "23456789TJQKA".indexOf(card[0]);

// Deal order from the 26 cards: player, dealer, then per war: three burned cards and the war card for the player,
// three burned cards and the war card for the dealer. 2 + 3 × 8 = 26 cards cover the first deal and three wars.
function play(cards, onTie, ante = 1) {
  const deal = { playerCard: cards[0], dealerCard: cards[1], warRounds: [] };
  let p = cards[0], d = cards[1];
  if (rank(p) !== rank(d)) return { deal, status: rank(p) > rank(d) ? "player-win" : "player-lose", staked: ante, payout: rank(p) > rank(d) ? 2 * ante : 0, ties: 0 };
  if (onTie === "surrender") return { deal, status: "player-surrender", staked: ante, payout: ante / 2, ties: 1 };
  let ties = 1;
  for (let k = 0; k < 3; k++) {
    const o = 2 + 8 * k;
    const r = { playerBurned: cards.slice(o, o + 3), playerCard: cards[o + 3], dealerBurned: cards.slice(o + 4, o + 7), dealerCard: cards[o + 7] };
    deal.warRounds.push(r);
    p = r.playerCard; d = r.dealerCard;
    if (rank(p) !== rank(d)) return { deal, status: rank(p) > rank(d) ? "player-war-win" : "player-war-lose", staked: 2 * ante, payout: rank(p) > rank(d) ? 3 * ante : 0, ties };
    ties += 1;
  }
  return { deal, status: "four-ties", staked: 2 * ante, payout: 12 * ante, ties };
}

// Reference cases: the seed commitment, every card dealt, the outcome and the payout (stake 0.10).
const cases = read("02-rng/reference-cases.json");
let failures = 0;
for (const c of cases) {
  const cards = result(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  const checks = [];
  if (e.firstRanks) checks.push(["first ranks", cards.slice(0, 10).map((x) => x[0]), e.firstRanks]);
  else {
    const g = play(cards, c.onTie ?? "war", 0.1);
    checks.push(
      ["deal", { playerCard: g.deal.playerCard, dealerCard: g.deal.dealerCard, warRounds: g.deal.warRounds }, { playerCard: e.playerCard, dealerCard: e.dealerCard, warRounds: e.warRounds }],
      ["status", g.status, e.status], ["staked", Math.round(g.staked * 1e6) / 1e6, e.staked], ["payout", Math.round(g.payout * 1e6) / 1e6, e.payout],
    );
  }
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);

if (failures) process.exit(1);
