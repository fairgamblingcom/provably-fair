// Proves the seed commitment and reproduces every row, multiplier and payout of the session. Usage: node rainbet/audits/tower/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { tower } from "../../../provably-fair/tower.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const { ladder } = read("04-rtp-payouts/ladder.json");

// Reference cases: the seed commitment, all eight rows (round 1 is the bottom row), the multiplier after every row
// the player climbed, the final multiplier and the payout (bet times multiplier, not rounded to cents).
const cases = read("02-rng/reference-cases.json");
let failures = 0;
for (const c of cases) {
  const rows = Array.from({ length: 8 }, (_, i) => tower(c.serverSeed, c.clientSeed, c.nonce, c.risk, i + 1));
  const e = c.expected;
  const checks = [["rows", rows, e.rows]];
  if (c.picks) {
    let climbed = 0;
    for (const p of c.picks) { if (!rows[climbed][p]) break; climbed += 1; }
    const lost = climbed < c.picks.length;
    const m = lost ? 0 : ladder[c.risk][climbed - 1];
    checks.push(["step multipliers", ladder[c.risk].slice(0, climbed).concat(lost ? [0] : []), e.stepMultipliers]);
    checks.push(["ended", lost ? "lost" : "cashed out", e.ended], ["multiplier", m, e.multiplier], ["payout", Math.round(0.1 * m * 1e6) / 1e6, e.payout]);
  }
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
