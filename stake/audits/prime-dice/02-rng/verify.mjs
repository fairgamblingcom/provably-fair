// Stake Prime Dice, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/prime-dice/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { multiplier, result, statedChance, wins } from "../../../provably-fair/prime-dice.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));

// Every reference case must reproduce: the seed commitment, the roll, win or loss, the win chance and the
// multiplier the game stated for the setting, and the payout. A payout is the bet amount times the unrounded
// multiplier, rounded to 8 decimals.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { roll } = result(c.serverSeed, c.clientSeed, c.nonce);
  const checks = [["roll", roll, c.expected.roll]];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    const won = wins(roll, c.bet);
    checks.push(["win", won, c.expected.win]);
    checks.push(["stated chance", statedChance(c.bet), c.expected.statedChancePercent]);
    checks.push(["multiplier shown", Number(multiplier(c.bet).toFixed(4)), c.expected.multiplierShown]);
    checks.push(["payout", won ? Number((c.bet.amount * multiplier(c.bet)).toFixed(8)) : 0, c.expected.payout]);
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
