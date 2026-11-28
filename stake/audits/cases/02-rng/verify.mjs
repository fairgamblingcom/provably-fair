// Stake Cases, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/cases/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { DIFFICULTIES, TABLES, result } from "../../../provably-fair/cases.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the multiplier of the case, the payout and the change
// of the balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const round = result(c.serverSeed, c.clientSeed, c.nonce, c.settings);
  const checks = [["multiplier", round.multiplier, c.expected.multiplier]];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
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
// The tables in the code must be the tables read from the game, each of which names its screenshots.
const tables = read("../04-rtp-payouts/payouts.json").tables;
let rows = 0;
for (const difficulty of DIFFICULTIES) {
  rows += TABLES[difficulty].length;
  if (!same(tables[difficulty].cases.map((r) => [r.multiplier, Math.round(r.statedChancePercent * 10000)]), TABLES[difficulty])) {
    failures += 1;
    console.log(`FAIL  table ${difficulty}: the code and payouts.json differ`);
  }
}
console.log(`reference cases   ${cases.length} cases and ${DIFFICULTIES.length} tables with ${rows} rows, ${failures} failures`);

process.exit(failures ? 1 : 0);
