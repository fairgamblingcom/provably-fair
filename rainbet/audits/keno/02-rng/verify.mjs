// Proves the seed commitment and reproduces every draw and payout of the session. Usage: node rainbet/audits/keno/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { hits, result } from "../../../provably-fair/keno.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const { tables } = read("04-rtp-payouts/pay-tables.json");

// Every reference case must reproduce: the seed commitment, the drawn numbers in the server's order, and the payout
// from the pay table, cut off after four decimals.
const cases = read("02-rng/reference-cases.json");
let failures = 0;
for (const c of cases) {
  const drawn = result(c.serverSeed, c.clientSeed, c.nonce, c.difficulty);
  const e = c.expected;
  const checks = [];
  if (e.drawn) checks.push(["drawn", drawn, e.drawn]);
  if (e.drawnSorted) checks.push(["drawn numbers", [...drawn].sort((a, b) => a - b), e.drawnSorted]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    const m = tables[c.difficulty][c.bet.picked.length][hits(drawn, c.bet.picked)];
    checks.push(["payout", Math.floor(c.bet.amount * m * 1e4 + 1e-9) / 1e4, e.payout]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);

if (failures) process.exit(1);
