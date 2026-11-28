// Stake Plinko, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/plinko/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { PAYOUTS, RISKS, ROWS, multiplier, result } from "../../../provably-fair/plinko.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the path where Stake showed it, the bin and the
// payout. A payout on screen is the bet amount times the multiplier, shown with 8 decimals.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { path, bin } = result(c.serverSeed, c.clientSeed, c.nonce, c.settings);
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.expected.path) checks.push(["path", path, c.expected.path]);
  if (c.expected.multiplier !== undefined) checks.push(["multiplier", multiplier(c.settings, bin), c.expected.multiplier]);
  if (c.expected.payout !== undefined) checks.push(["payout", Number((c.bet.amount * multiplier(c.settings, bin)).toFixed(8)), c.expected.payout]);
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}

// The tables in the code must be the tables read from the game, each of which names its screenshot.
const tables = read("../04-rtp-payouts/payouts.json").tables;
for (const risk of RISKS) {
  for (const rows of ROWS) {
    if (!same(tables[risk]?.[rows]?.multipliers, PAYOUTS[risk][rows])) {
      failures += 1;
      console.log(`FAIL  table ${risk} ${rows}: the code and payouts.json differ`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases and 36 tables, ${failures} failures`);

process.exit(failures ? 1 : 0);
