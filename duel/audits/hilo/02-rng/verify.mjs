// Proves every Hilo reference case: seed hash, every card, the guesses offered, the multipliers shown and the payouts. Run: node duel/audits/hilo/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256OfBytes } from "../../../provably-fair/core.mjs";
import { card, cards, factor, guesses, rank, wins } from "../../../provably-fair/hilo.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const shownRank = (c) => c.replace(/[DHSC]$/, "");
const floor2 = (m) => (Math.floor(m * 100 + 1e-9) / 100).toFixed(2);
let failures = 0;
const check = (id, what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
};

// The balances before the session (after the last Keno bet) and the stake of 0.01 USD in USDT, from the WebSocket frames.
let cashBefore = 0.741740756236001445;
const stake = 4.2090023391292576 - 4.198990124227077;
let payouts = 0;
const cases = read("02-rng/reference-cases.json");
for (const c of cases) {
  const e = c.expected;
  if (c.serverSeedHash) check(c.id, "hash", sha256OfBytes(c.serverSeed), c.serverSeedHash);
  if (e.next50Ranks) check(c.id, "next 50 cards", cards(c.serverSeed, c.clientSeed, c.nonce, 50).map(shownRank), e.next50Ranks);
  if (e.first18Cards) check(c.id, "first 18 cards with suits", cards(c.serverSeed, c.clientSeed, c.nonce, 18), e.first18Cards);
  if (!c.bet) continue;
  let current = rank(c.bet.startCard);
  let multiplier = 1;
  let lost = false;
  const drawn = [];
  const shown = [];
  c.bet.steps.forEach((step, cursor) => {
    const next = card(c.serverSeed, c.clientSeed, c.nonce, cursor);
    drawn.push(shownRank(next));
    const g = guesses(current);
    if (step.guess !== "skip") {
      const offered = `${g.upper.label} ${((g.upper.ranks / 13) * 100).toFixed(2)}% / ${g.lower.label} ${((g.lower.ranks / 13) * 100).toFixed(2)}%`;
      check(c.id, `guesses offered at step ${cursor + 1}`, offered, step.offered);
      if (wins(current, step.guess, rank(next))) multiplier *= factor(current, step.guess);
      else lost = true;
    }
    shown.push(step.guess === "skip" ? "Skip" : lost ? "0.00x" : `${floor2(multiplier)}x`);
    current = rank(next);
  });
  check(c.id, "cards", drawn, e.cards);
  check(c.id, "multipliers on the cards", shown, e.shownOnCards);
  check(c.id, "round lost", lost, !c.bet.cashedOut);
  check(c.id, "multiplier on the record", lost ? "0.00" : floor2(multiplier), e.multiplierOnRecord);
  const after = e.balanceAfterCashout;
  if (after && !lost) {
    const before = e.balanceAfterTheStake ? Number(e.balanceAfterTheStake.cashoutable_balance) : cashBefore;
    const paid = Number(after.cashoutable_balance) - before;
    check(c.id, "payout in USDT", paid.toFixed(10), (multiplier * stake).toFixed(10));
    payouts += 1;
  }
  if (after) cashBefore = Number(after.cashoutable_balance);
}
console.log(`reference cases   ${cases.length} cases, ${payouts} payouts checked against the balance, ${failures} failures`);
process.exit(failures ? 1 : 0);
