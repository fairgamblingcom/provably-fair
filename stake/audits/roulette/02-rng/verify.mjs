// Stake Roulette, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/roulette/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { RED, payout, result } from "../../../provably-fair/roulette.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the pocket and the payout of the chips on the board.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { pocket } = result(c.serverSeed, c.clientSeed, c.nonce);
  const checks = [["pocket", pocket, c.expected.pocket]];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) checks.push(["payout", Number(payout(pocket, c.bet.chips).toFixed(8)), c.expected.payout]);
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
// The colours in the code must be the colours read from the game's board.
if (!same(read("../04-rtp-payouts/payouts.json").board.red, RED)) {
  failures += 1;
  console.log("FAIL  the red pockets in the code and in payouts.json differ");
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);

process.exit(failures ? 1 : 0);
