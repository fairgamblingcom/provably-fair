// Proves the seed commitment and reproduces every lane, multiplier and payout of the session. Usage: node rainbet/audits/chicken-cross/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { chickenCross, difficulties, survivalMultiplier, toString } from "../../../provably-fair/chicken-cross.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const lanes = Object.fromEntries(Object.entries(difficulties).map(([d, { maxRounds }]) => [d, Array.from({ length: maxRounds }, (_, i) => Number(toString(survivalMultiplier(d, i + 1))))]));
const highestPayable = (serverSeed, clientSeed, nonce, risk) => {
  const hidden = Number(chickenCross(serverSeed, clientSeed, nonce, risk, 1).hiddenMultiplier);
  return lanes[risk].filter((m) => m <= hidden).at(-1) ?? 0;
};

// Reference cases. One hidden multiplier per bet decides every lane: a lane is crossed while the hidden multiplier
// is at least the lane's multiplier. Checked: the multiplier and win percentage of every lane the server answered, how
// the round ended, the payout (bet times multiplier, not rounded to cents), and the verifier's highest payable lane.
const cases = read("02-rng/reference-cases.json");
let failures = 0;
for (const c of cases) {
  const e = c.expected;
  const checks = [];
  if (e.highestPayable !== undefined) checks.push(["highest payable", highestPayable(c.serverSeed, c.clientSeed, c.nonce, c.risk), e.highestPayable]);
  if (e.laneMultipliers) {
    const got = e.laneMultipliers.map((_, i) => chickenCross(c.serverSeed, c.clientSeed, c.nonce, c.risk, i + 1));
    checks.push(["lane multipliers", got.map((g) => g.multiplier), e.laneMultipliers], ["win percentages", got.map((g) => Number(g.winPercentage)), e.winPercentages]);
    const lost = got.at(-1).multiplier === 0;
    checks.push(["ended", lost ? "lost" : "cashed out", e.ended], ["payout", lost ? 0 : Math.round(0.1 * got.at(-1).multiplier * 1e6) / 1e6, e.payout]);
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
