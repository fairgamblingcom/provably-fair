// Proves the seed commitment and reproduces every coin, multiplier, chance and payout of the session. Usage: node rainbet/audits/coinflip/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { result } from "../../../provably-fair/coinflip.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// The chance of at least k of n coins on the picked side, and the multiplier the game shows: 0.98 divided by it,
// cut off after four decimals.
const binom = (n, k) => { let r = 1n; for (let i = 1n; i <= BigInt(k); i++) r = (r * (BigInt(n) - BigInt(k) + i)) / i; return r; };
const winning = (n, k) => { let w = 0n; for (let j = k; j <= n; j++) w += binom(n, j); return w; };
const chance = (n, k) => Number(winning(n, k)) / 2 ** n;
const multiplierOf = (n, k) => Math.floor((0.98 / chance(n, k)) * 1e4 + 1e-9) / 1e4;

// Every reference case must reproduce: the seed commitment, every coin, win or loss, the shown multiplier and chance,
// and the payout.
const cases = read("02-rng/reference-cases.json");
let failures = 0;
for (const c of cases) {
  const sides = result(c.serverSeed, c.clientSeed, c.nonce, c.coins);
  const e = c.expected;
  const checks = [];
  if (e.sides) checks.push(["coins", sides, e.sides]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    const n = c.coins, k = c.bet.min;
    const won = sides.filter((s) => s === c.bet.side).length >= k;
    const m = c.bet.mode === "classic" ? 1.96 : multiplierOf(n, k);
    checks.push(["win", won, e.win]);
    checks.push(["multiplier shown", m, c.bet.multiplierShown]);
    checks.push(["chance shown", Math.floor(chance(n, k) * 1e6) / 1e4, Math.floor(c.bet.chanceShown * 1e4) / 1e4]);
    checks.push(["payout", won ? Math.floor(c.bet.amount * m * 1e4 + 1e-9) / 1e4 : 0, e.payout]);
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
