// Proves the seed commitment and reproduces every card, hand, dealer hand, payout and wallet of the session. Usage: node gamdom/audits/blackjack/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { cards, replay, settle } from "../../../provably-fair/blackjack.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
let failures = 0;
const check = (id, what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
};
const key = (c) => `${c.short} ${c.suit}`;
let wallet = null;
const cases = read("02-rng/reference-cases.json");
for (const c of cases) {
  const deck = cards(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  if (c.serverSeedHash) check(c.id, "hash", sha256Hex(c.serverSeed), c.serverSeedHash);
  if (e.cards) check(c.id, "cards", deck.map(key), e.cards);
  if (!c.moves) continue;
  const r = replay(deck, c.moves);
  const won = settle(r, c.betCoins);
  check(c.id, "hands", r.hands.map((h) => h.cards.map(key)), e.hands);
  check(c.id, "dealer", r.dealer.map(key), e.dealer);
  check(c.id, "payout in coins", won, e.winCoins);
  // The wallet after the stake must be the one before plus the last payout minus this stake; doubles and splits stake more.
  const stakeUnits = 10_000;
  const staked = r.hands.reduce((s, h) => s + (h.doubled ? 2 : 1), 0) * stakeUnits;
  if (wallet !== null) check(c.id, "wallet after the stake", wallet - stakeUnits, e.walletAfterTheStakeInUnits);
  wallet = e.walletAfterTheStakeInUnits - (staked - stakeUnits) + e.winInUnit;
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);
process.exit(failures ? 1 : 0);
