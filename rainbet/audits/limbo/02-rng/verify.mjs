// Proves the seed commitment and reproduces every result, chance and payout of the session. Usage: node rainbet/audits/limbo/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { result, wins } from "../../../provably-fair/limbo.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the result, win or loss, the stated chance, the payout.
const cases = read("02-rng/reference-cases.json");
let failures = 0;
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  const checks = [["shown", r.shown, e.shown]];
  if (e.v !== undefined) checks.push(["v", r.v, e.v]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    const won = wins(r.shown, c.bet);
    checks.push(["win", won, e.win]);
    checks.push(["stated chance", Number((99 / c.bet.target).toFixed(8)), c.bet.chanceShown]);
    checks.push(["payout", won ? Number((c.bet.amount * c.bet.target).toFixed(4)) : 0, e.payout]);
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
