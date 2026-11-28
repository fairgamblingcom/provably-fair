// Stake Snakes, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/snakes/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { DIFFICULTIES, FIRST_ROLL, LATER_ROLLS, play, result } from "../../../provably-fair/snakes.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the two dice and the multiplier of all five rolls
// (a bet record shows them all, also the rolls that were not played), whether the bet was cashed out, the total
// multiplier the game showed after every roll, the payout and the change of the balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { rolls } = result(c.serverSeed, c.clientSeed, c.nonce, c.settings);
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  checks.push(["dice", rolls.map((r) => r.dice), c.expected.dice]);
  checks.push(["multipliers", rolls.map((r) => r.multiplier), c.expected.multipliers]);
  if (c.bet) {
    const outcome = play(rolls, c.bet.rollsPlayed);
    const totals = [];
    for (let i = 1; i <= outcome.endedAtRoll; i++) {
      const soFar = play(rolls, i);
      if (!soFar.lost) totals.push(Number(soFar.multiplier.toFixed(2)));
    }
    const payout = outcome.lost ? 0 : Number((c.bet.amount * outcome.multiplier).toFixed(8));
    checks.push(["cashed out", !outcome.lost, c.expected.cashedOut]);
    checks.push(["rolls played", outcome.endedAtRoll, c.bet.rollsPlayed]);
    checks.push(["totals shown", totals, c.expected.totalsShown]);
    checks.push(["payout", payout, c.expected.payout]);
    checks.push(["balance change", Number((payout - c.bet.amount).toFixed(8)), c.expected.balanceChange]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}

// The boards in the code must be the boards read from the game, each of which names its screenshot.
const boards = read("../04-rtp-payouts/payouts.json").boards;
for (const difficulty of DIFFICULTIES) {
  if (!same(boards[difficulty]?.firstRoll, FIRST_ROLL[difficulty]) || !same(boards[difficulty]?.laterRolls, LATER_ROLLS[difficulty])) {
    failures += 1;
    console.log(`FAIL  board ${difficulty}: the code and payouts.json differ`);
  }
}
console.log(`reference cases   ${cases.length} cases and ${DIFFICULTIES.length * 2} boards, ${failures} failures`);

process.exit(failures ? 1 : 0);
