// Stake Packs, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/packs/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { GROUPS, MAPPING, result } from "../../../provably-fair/packs.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the five card numbers in their order, the multiplier
// of every card where Stake's calculation page shows it, the total multiplier, the payout and the change of the
// balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const round = result(c.serverSeed, c.clientSeed, c.nonce);
  const checks = [["cards", round.ids, c.expected.cards]];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.expected.multipliers) checks.push(["multipliers", round.multipliers, c.expected.multipliers]);
  if (c.bet) {
    const payout = Number((c.bet.amount * round.multiplier).toFixed(8));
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
// The mapping in the code must be the mapping read from Stake's calculation page, card by card, and the pay table of
// the game must give the same chance for every multiplier as the ranges of its cards add up to.
const payouts = read("../04-rtp-payouts/payouts.json");
if (!same(payouts.mapping.map((m) => [m.id, m.multiplier, Math.round(Number(m.to) * 1e8)]), MAPPING.map((m) => [m.id, m.multiplier, m.upper]))) {
  failures += 1;
  console.log("FAIL  mapping: the code and payouts.json differ");
}
if (!same(payouts.payTable.map((r) => [r.multiplier, r.statedChancePercent]), GROUPS.map(([multiplier, count, width]) => [multiplier, Number(((count * width) / 1e6).toFixed(5))]))) {
  failures += 1;
  console.log("FAIL  pay table: the chances of the game and the ranges of the mapping differ");
}
console.log(`reference cases   ${cases.length} cases, ${MAPPING.length} cards and ${GROUPS.length} pay table rows, ${failures} failures`);

process.exit(failures ? 1 : 0);
