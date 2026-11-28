// Proves the seed commitment and reproduces every roll, multiplier and payout of the session. Usage: node rainbet/audits/dice/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { UINT32, gameStream, sha256Hex } from "../../../provably-fair/core.mjs";
import { RANGE, result, wins } from "../../../provably-fair/dice.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// The multiplier the game shows for a chance of n hundredths of a percent, and what a win paid at a bet of 0.10.
const multiplierOf = (n) => Math.round((9900 / n) * 1e4) / 1e4;
const paidAt010 = (m) => Math.floor(Math.round(0.1 * m * 1e8) / 1e4) / 1e4;

// Every reference case must reproduce: the seed commitment, the roll, win or loss, the multiplier the game showed
// for the chance it showed, and the payout the server sent.
const cases = read("02-rng/reference-cases.json");
let failures = 0;
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  const checks = [["roll", r.roll, e.roll]];
  if (e.value !== undefined) checks.push(["value", r.value, e.value]);
  if (e.firstSkipped) checks.push(["first number skipped", gameStream(c.serverSeed, c.clientSeed, c.nonce, "dice").next().value >= UINT32 - (UINT32 % RANGE), true]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    const won = wins(r.value, c.bet);
    const n = c.bet.over ? RANGE - Math.round(c.bet.target * 100) : Math.round(c.bet.target * 100);
    checks.push(["win", won, e.win]);
    checks.push(["chance shown", n / 100, c.bet.chanceShown]);
    checks.push(["multiplier shown", multiplierOf(n), c.bet.multiplierShown]);
    checks.push(["payout", won ? paidAt010(c.bet.multiplierShown) : 0, e.payout]);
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
