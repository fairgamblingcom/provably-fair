// Proves the seed commitment and reproduces every HMAC, symbol, state, multiplier and cash out of the session. Usage: node gamdom/audits/twist/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { potential, spin } from "../../../provably-fair/twist.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
let failures = 0;
const check = (id, what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
};
const cases = read("02-rng/reference-cases.json");
const bets = cases.filter((x) => x.serverSeedHash);
for (const c of cases) {
  const r = spin(c.serverSeed, c.clientSeed, c.nonce, { planet: c.stateBefore.planet, sun: c.stateBefore.sun, moon: c.stateBefore.moon });
  const e = c.expected;
  if (c.serverSeedHash) check(c.id, "hash", sha256Hex(c.serverSeed), c.serverSeedHash);
  if (e.digest) check(c.id, "HMAC", r.hex, e.digest);
  check(c.id, "symbol", r.symbol, e.symbol);
  check(c.id, "state after", { planet: r.after.planet, moon: r.after.moon, sun: r.after.sun }, e.stateAfter);
  check(c.id, "spin multiplier", r.spinMultiplier, e.spinMultiplier);
  if (e.sessionStatus === "active") check(c.id, "potential", potential(r.after), e.potentialMultiplier);
  // A cash out of everything pays the bank times the stake in coins, rounded half up; of the latest spin, its multiplier.
  if (e.cashout) {
    const m = e.cashout.type === "all" ? potential(r.after) : Math.max(...bets.filter((x) => x.nonce <= c.nonce && x.expected.spinMultiplier > 0).map((x) => x.expected.spinMultiplier).slice(-1));
    check(c.id, "cash out in coins", Math.round(15 * m), e.cashout.amountInCoin);
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);
process.exit(failures ? 1 : 0);
