// Stake Rock Paper Scissors, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/rock-paper-scissors/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { multiplier, play, result } from "../../../provably-fair/rock-paper-scissors.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const MAX_WINS = 15;

// Every reference case must reproduce: the seed commitment, the hands of the house in their order, the outcome of
// every round the player played, the multiplier shown after every round and the payout.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { house } = result(c.serverSeed, c.clientSeed, c.nonce, c.expected.house.length);
  const checks = [["house", house, c.expected.house]];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    const game = play(house, c.bet.picks);
    let wins = 0;
    checks.push(["rounds", game.rounds, c.expected.rounds]);
    checks.push(["multipliers shown", game.rounds.filter((r) => r !== "lose").map((r) => ((wins += r === "win" ? 1 : 0), wins ? Number(multiplier(wins).toFixed(2)) : 1)), c.expected.multipliersShown]);
    checks.push(["payout", game.lost ? 0 : Number((c.bet.amount * multiplier(game.wins)).toFixed(8)), c.expected.payout]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
// The ladder the game shows must be the multipliers of the code.
const ladder = read("../04-rtp-payouts/payouts.json").ladder;
if (!same(ladder, Array.from({ length: MAX_WINS }, (_, i) => multiplier(i + 1).toFixed(2)))) {
  failures += 1;
  console.log("FAIL  ladder: the code and payouts.json differ");
}
console.log(`reference cases   ${cases.length} cases and ${ladder.length} ladder steps, ${failures} failures`);

process.exit(failures ? 1 : 0);
