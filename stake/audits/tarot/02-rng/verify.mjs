// Stake Tarot, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/tarot/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { DIFFICULTIES, TABLES, enumerate, result } from "../../../provably-fair/tarot.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Stake shows a multiplier with two decimals. A product such as 0.105 is shown as 0.11 or as 0.10, so a shown value
// matches when it is at most half a hundredth away.
const shows = (exact, shown) => Math.abs(exact - shown) <= 0.005000001 * Math.max(1, shown / 100);

// Every reference case must reproduce: the seed commitment, the multipliers of the three cards where Stake's
// calculation page shows them, the final multiplier the game showed, the payout and the change of the balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const round = result(c.serverSeed, c.clientSeed, c.nonce, c.settings);
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.expected.cardMultipliers) checks.push(["card multipliers", round.multipliers, c.expected.cardMultipliers]);
  checks.push(["multiplier shown", shows(round.multiplier, c.expected.multiplierShown), true]);
  if (c.bet) {
    const payout = Number((c.bet.amount * round.multiplier).toFixed(8));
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

// The tables in the code must be the tables read from the game. The game also lists every final multiplier with its
// chance. The list must be the products of the card tables: the game puts products that it shows as the same value
// into one row, so every row must be one or more products next to each other whose chances add up to the stated one.
// This is a check of what the game displays. The payout uses the product itself.
const exact = DIFFICULTIES.map((difficulty) => enumerate({ difficulty }));
const tables = read("../04-rtp-payouts/payouts.json").tables;
let listed = 0;
DIFFICULTIES.forEach((difficulty, d) => {
  const table = tables[difficulty];
  for (const kind of ["minor", "major"]) {
    if (!same(table[kind].map((r) => [r.multiplier, Math.round(r.statedChancePercent * 10)]), TABLES[difficulty][kind])) {
      failures += 1;
      console.log(`FAIL  table ${difficulty} ${kind}: the code and payouts.json differ`);
    }
  }
  // The chance of a product from the stated chances of the cards, in percent.
  const products = new Map();
  for (const [a, pa] of TABLES[difficulty].minor) for (const [b, pb] of TABLES[difficulty].major) for (const [c, pc] of TABLES[difficulty].minor) {
    // Multiplied as plain floating-point numbers, as the game does: 0.15 × 10 × 0.35 and 0.35 × 10 × 0.15 then differ
    // in the last digit, and the game lists them as 0.52× and 0.53×.
    const product = a * b * c;
    products.set(product, (products.get(product) ?? 0) + (pa * pb * pc) / 1e7);
  }
  const sorted = [...products].sort((x, y) => y[0] - x[0]);
  let next = 0;
  for (const row of table.finalMultipliers) {
    listed += 1;
    let sum = 0;
    let ok = false;
    while (next < sorted.length && shows(sorted[next][0], row.shown)) {
      sum += sorted[next][1];
      next += 1;
      if (Math.abs(sum - row.statedChancePercent) <= 0.00011) {
        ok = true;
        // A following product can belong to the same row only if the sum is still short of the stated chance.
        if (!(next < sorted.length && shows(sorted[next][0], row.shown) && Math.abs(sum + sorted[next][1] - row.statedChancePercent) <= 0.00011)) break;
      }
    }
    if (!ok) {
      failures += 1;
      console.log(`FAIL  ${difficulty} final multiplier ${row.shown}× at ${row.statedChancePercent} %: the products of the card tables give ${sum} %`);
    }
  }
  if (next !== sorted.length) {
    failures += 1;
    console.log(`FAIL  ${difficulty}: ${sorted.length - next} products are missing from the game's list`);
  }
  void d;
});
console.log(`reference cases   ${cases.length} cases, ${DIFFICULTIES.length * 2} card tables and ${listed} listed final multipliers, ${failures} failures`);

process.exit(failures ? 1 : 0);
