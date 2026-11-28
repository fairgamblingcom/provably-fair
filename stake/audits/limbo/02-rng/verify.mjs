// Stake Limbo, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/limbo/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { result, statedChance, wins } from "../../../provably-fair/limbo.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the number k on the calculation page, the full result
// the server sent or the calculation page showed, the result as shown, win or loss, the stated chance, the payout and
// the balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  const checks = [["raw result", r.raw, e.raw]];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (e.k !== undefined) checks.push(["k", r.k, e.k]);
  if (e.shown !== undefined) checks.push(["shown", r.shown, e.shown]);
  if (c.bet) {
    const won = wins(r.raw, c.bet);
    checks.push(["win", won, e.win]);
    if (e.statedChancePercent !== undefined) checks.push(["stated chance", Number(statedChance(c.bet).toFixed(8)), e.statedChancePercent]);
    if (e.payout !== undefined) checks.push(["payout", won ? Number((c.bet.amount * c.bet.target).toFixed(8)) : 0, e.payout]);
    if (e.balanceAfter !== undefined) checks.push(["balance", (Number(e.balanceBefore) + (won ? c.bet.amount * c.bet.target : 0) - c.bet.amount).toFixed(8), e.balanceAfter]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);

process.exit(failures ? 1 : 0);
