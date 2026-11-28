// Proves the seed commitment and reproduces every winning number, multiplier and payout of the session. Usage: node rainbet/audits/roulette/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { roulette } from "../../../provably-fair/roulette.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const { bets } = read("04-rtp-payouts/pay-table.json");
const byType = Object.fromEntries(bets.map((b) => [b.type, b]));
const wins = (bet, n) => (bet.type === "straight-up" ? bet.numbers.includes(n) : byType[bet.type].numbers.includes(n));

// Reference cases: the seed commitment, the winning number, which bets of the round won, the multiplier and the payout.
const cases = read("02-rng/reference-cases.json");
let failures = 0;
for (const c of cases) {
  const n = roulette(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  const checks = [["winning number", n, e.winningNumber]];
  if (c.bet) {
    const won = c.bet.filter((b) => wins(b, n));
    const paid = won.reduce((a, b) => a + b.amount * byType[b.type].multiplier, 0);
    const staked = c.bet.reduce((a, b) => a + b.amount, 0);
    checks.push(["winning types", won.filter((b) => b.type !== "straight-up").map((b) => b.type), e.winningTypes.filter((t) => t !== "straight-up")]);
    checks.push(["multiplier", Math.round((paid / staked) * 1e4) / 1e4, e.multiplier], ["payout", Math.round(paid * 1e4) / 1e4, e.payout]);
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
