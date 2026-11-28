// Stake Moles, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/moles/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { MOLES, multiplier, result, roundsWon, shownMultiplier } from "../../../provably-fair/moles.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the holes with a mole in every round (in Stake's order
// where its calculation page shows it, otherwise as the bet record shows them), how many rounds the picks won, the
// total multiplier, the total profit and the next multiplier the game showed after every round won, the payout and
// the change of the balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const round = result(c.serverSeed, c.clientSeed, c.nonce, c.settings);
  const { moles } = c.settings;
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.expected.roundsInDrawOrder) checks.push(["rounds in draw order", round.rounds, c.expected.roundsInDrawOrder]);
  if (c.expected.rounds) checks.push(["rounds", round.rounds.map((holes) => [...holes].sort((a, b) => a - b)), c.expected.rounds]);
  if (c.bet) {
    const won = roundsWon(round.rounds, c.bet.picks);
    const cashedOut = won === c.bet.picks.length;
    const steps = Array.from({ length: won }, (_, i) => i + 1);
    const payout = cashedOut ? Number((c.bet.amount * multiplier({ moles, rounds: won })).toFixed(8)) : 0;
    checks.push(["rounds won", won, c.expected.roundsWon]);
    checks.push(["cashed out", cashedOut, c.expected.cashedOut]);
    checks.push(["totals shown", steps.map((n) => shownMultiplier({ moles, rounds: n })), c.expected.totalsShown]);
    checks.push(["profits shown", steps.map((n) => Number((c.bet.amount * multiplier({ moles, rounds: n }) - c.bet.amount).toFixed(8))), c.expected.profitsShown]);
    checks.push(["next shown", steps.map((n) => shownMultiplier({ moles, rounds: n + 1 })), c.expected.nextShown]);
    checks.push(["payout", payout, c.expected.payout]);
    // The balance is shown with 8 decimals and can be one unit of the last decimal off the sum of its changes.
    checks.push(["balance change", Math.abs(payout - c.bet.amount - c.expected.balanceChange) < 1.5e-8, true]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
// The multiplier of the first round in the code must be the one read from the game for every number of moles.
const firstRound = read("../04-rtp-payouts/payouts.json").firstRound;
for (const moles of MOLES) {
  if (shownMultiplier({ moles, rounds: 1 }) !== firstRound[moles]?.shown) {
    failures += 1;
    console.log(`FAIL  first round with ${moles} moles: the game shows ${firstRound[moles]?.shown}, the code gives ${shownMultiplier({ moles, rounds: 1 })}`);
  }
}
console.log(`reference cases   ${cases.length} cases and ${MOLES.length} first-round multipliers, ${failures} failures`);

process.exit(failures ? 1 : 0);
