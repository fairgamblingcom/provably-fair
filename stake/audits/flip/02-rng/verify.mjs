// Stake Flip, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/flip/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { correctPicks, multiplier, result } from "../../../provably-fair/flip.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the flips Stake showed, in their order, whether the
// round was cashed out, the multiplier shown after every correct pick and the payout. A payout on screen is the bet
// amount times the multiplier, shown with 8 decimals.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { flips } = result(c.serverSeed, c.clientSeed, c.nonce);
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.expected.flips) checks.push(["flips", flips.slice(0, c.expected.flips.length), c.expected.flips]);
  if (c.bet) {
    const correct = correctPicks(flips, c.bet.picks);
    const won = correct === c.bet.picks.length;
    checks.push(["cashed out", won, c.expected.cashedOut]);
    if (c.expected.multipliersShown) checks.push(["multipliers shown", Array.from({ length: correct }, (_, i) => Number(multiplier(i + 1).toFixed(2))), c.expected.multipliersShown]);
    if (c.expected.payout !== undefined) checks.push(["payout", won ? Number((c.bet.amount * multiplier(correct)).toFixed(8)) : 0, c.expected.payout]);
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
