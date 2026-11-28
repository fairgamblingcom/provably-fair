// Stake Dice, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/dice/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { multiplier, result, wins } from "../../../provably-fair/dice.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));

// Every reference case must reproduce: the seed commitment, the roll where Stake showed it, win or loss, and the
// payout. A payout is the bet amount times the unrounded multiplier, rounded to 8 decimals.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { roll } = result(c.serverSeed, c.clientSeed, c.nonce);
  const checks = [];
  if (c.expected.roll !== undefined) checks.push(["roll", roll, c.expected.roll]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    const won = wins(roll, c.bet);
    checks.push(["win", won, c.expected.win]);
    if (c.expected.payout !== undefined) checks.push(["payout", won ? Number((c.bet.amount * multiplier(c.bet)).toFixed(8)) : 0, c.expected.payout]);
  }
  for (const [what, got, want] of checks) {
    if (String(got) !== String(want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${got}, want ${want}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);

process.exit(failures ? 1 : 0);
