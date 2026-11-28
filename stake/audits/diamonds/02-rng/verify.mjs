// Stake Diamonds, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/diamonds/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { PAYOUTS, enumerate, result } from "../../../provably-fair/diamonds.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the five gems in the order they are dealt, the
// multiplier and the payout. A payout on screen is the bet amount times the multiplier, shown with 8 decimals.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { gems, multiplier } = result(c.serverSeed, c.clientSeed, c.nonce);
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.expected.gems) checks.push(["gems", gems, c.expected.gems]);
  if (c.expected.multiplier !== undefined) checks.push(["multiplier", multiplier, c.expected.multiplier]);
  if (c.expected.payout !== undefined) checks.push(["payout", Number((c.bet.amount * multiplier).toFixed(8)), c.expected.payout]);
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}

// The multipliers in the code must be the rows read from the game, each of which names its screenshot.
const exact = enumerate();
const rows = read("../04-rtp-payouts/payouts.json").rows;
if (!same(rows.map((r) => r.multiplier), PAYOUTS.map((p) => p.multiplier))) {
  failures += 1;
  console.log("FAIL  payout rows: the code and payouts.json differ");
}
// The game states the chance of every row in percent, rounded to two decimals. It must be the exact chance, rounded.
rows.forEach((r, i) => {
  if (Math.round(exact.rows[i].chance * 10000) / 100 !== r.statedChancePercent) {
    failures += 1;
    console.log(`FAIL  row ${i + 1}: the game states ${r.statedChancePercent} %, exact is ${exact.rows[i].chance * 100} %`);
  }
});
console.log(`reference cases   ${cases.length} cases and ${rows.length} payout rows, ${failures} failures`);

process.exit(failures ? 1 : 0);
