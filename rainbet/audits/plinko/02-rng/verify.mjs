// Proves the seed commitment and reproduces every path, bucket and multiplier of the session. Usage: node rainbet/audits/plinko/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { plinkoBucket, plinkoPath } from "../../../provably-fair/plinko.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const { tables } = read("04-rtp-payouts/pay-tables.json");

// Reference cases: the seed commitment, the path of the ball (from the most significant bit of each number on, 1 is
// right), the bucket and the multiplier of the table.
const cases = read("02-rng/reference-cases.json");
let failures = 0;
for (const c of cases) {
  const path = plinkoPath(c.serverSeed, c.clientSeed, c.nonce, c.rows, c.risk === "rain" ? 0 : null);
  const bucket = plinkoBucket(path);
  const m = tables[c.risk][c.rows][bucket];
  const e = c.expected;
  const checks = [["multiplier", m, e.multiplier]];
  if (e.path) checks.push(["path", path, e.path], ["bucket", bucket, e.bucket], ["payout", Math.round(0.1 * m * 1e4) / 1e4, e.payout]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);

if (failures) process.exit(1);
