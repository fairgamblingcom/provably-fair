// Stake Baccarat, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/baccarat/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { PAYS, payout, result } from "../../../provably-fair/baccarat.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, all six cards where Stake's calculation page shows
// them, the cards and the total of both hands, the winner, the payout for the chips placed and the change of the
// balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const round = result(c.serverSeed, c.clientSeed, c.nonce);
  const checks = [
    ["player", round.playerCards, c.expected.player],
    ["player total", round.playerTotal, c.expected.playerTotal],
    ["banker", round.bankerCards, c.expected.banker],
    ["banker total", round.bankerTotal, c.expected.bankerTotal],
  ];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.expected.cards) checks.push(["cards", round.cards, c.expected.cards]);
  if (c.bet) {
    const stake = Object.values(c.bet.chips).reduce((sum, amount) => sum + amount, 0);
    const paid = Number(payout(round.winner, c.bet.chips).toFixed(8));
    checks.push(["winner", round.winner, c.expected.winner]);
    checks.push(["payout", paid, c.expected.payout]);
    checks.push(["balance change", Number((paid - stake).toFixed(8)), c.expected.balanceChange]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
// The payouts in the code must be the payouts read from the game.
const pays = read("../04-rtp-payouts/payouts.json").pays;
for (const field of Object.keys(PAYS)) {
  if (pays[field]?.multiplier !== PAYS[field]) {
    failures += 1;
    console.log(`FAIL  payout of ${field}: the code and payouts.json differ`);
  }
}
console.log(`reference cases   ${cases.length} cases and ${Object.keys(PAYS).length} payouts, ${failures} failures`);

process.exit(failures ? 1 : 0);
