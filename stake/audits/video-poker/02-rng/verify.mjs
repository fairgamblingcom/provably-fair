// Stake Video Poker, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/video-poker/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { PAYS, result } from "../../../provably-fair/video-poker.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the first ten cards of the deck where Stake's
// calculation page shows them, and for every bet of the session the first hand, the final hand after the cards held
// in the session, the line of the pay table, the multiplier, the payout and the change of the balance.
const cases = read("reference-cases.json");
const table = read("../04-rtp-payouts/payouts.json");
const shownName = Object.fromEntries(table.payTable.map((l) => [l.line, l.shown]));
let failures = 0;
for (const c of cases) {
  const round = result(c.serverSeed, c.clientSeed, c.nonce, { holds: c.bet?.holds });
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.expected.cards) checks.push(["cards", round.cards, c.expected.cards]);
  if (c.bet) {
    const payout = Number((c.bet.amount * round.multiplier).toFixed(8));
    checks.push(["first hand", round.dealt, c.expected.dealt]);
    checks.push(["cards held", c.bet.holds, c.expected.heldShown]);
    checks.push(["final hand", round.final, c.expected.final]);
    checks.push(["line", shownName[round.hand] ?? null, c.expected.lineShown]);
    checks.push(["multiplier", round.multiplier, c.expected.multiplier]);
    checks.push(["payout", payout, c.expected.payout]);
    checks.push(["balance change", Number((payout - c.bet.amount).toFixed(8)), c.expected.balanceChange]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
// The pay table in the code must be the pay table read from the game.
for (const l of table.payTable) {
  if (PAYS[l.line] !== l.multiplier) {
    failures += 1;
    console.log(`FAIL  pay table ${l.line}: the code and payouts.json differ`);
  }
}
console.log(`reference cases   ${cases.length} cases and ${table.payTable.length} lines of the pay table, ${failures} failures`);

process.exit(failures ? 1 : 0);
