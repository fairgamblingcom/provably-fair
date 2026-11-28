// Stake Chicken, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/chicken/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { DIFFICULTIES, maxSteps, multiplier, stepsSurvived, result, shownMultiplier } from "../../../provably-fair/chicken.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the death positions (as a sorted list, the way Stake
// shows them), the death point, how many steps the chicken survived, the multiplier shown after every step and the
// payout. A payout on screen is the bet amount times the multiplier that is not rounded, shown with 8 decimals.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { deathPositions, deathPoint } = result(c.serverSeed, c.clientSeed, c.nonce, c.settings);
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.expected.deathPositions) checks.push(["death positions", [...deathPositions].sort((a, b) => a - b), c.expected.deathPositions]);
  checks.push(["death point", deathPoint, c.expected.deathPoint]);
  if (c.bet) {
    const survived = stepsSurvived(deathPoint, c.bet.steps);
    const won = survived === c.bet.steps;
    checks.push(["cashed out", won, c.expected.cashedOut]);
    checks.push(["multipliers shown", Array.from({ length: survived }, (_, i) => shownMultiplier(c.settings, i + 1)), c.expected.multipliersShown]);
    checks.push(["payout", won ? Number((c.bet.amount * multiplier(c.settings, survived)).toFixed(8)) : 0, c.expected.payout]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}

// The ladder the game shows for every difficulty must be the multipliers of the code, written with two decimals.
const ladders = read("../04-rtp-payouts/payouts.json").ladders;
let steps = 0;
for (const difficulty of Object.keys(DIFFICULTIES)) {
  const inCode = Array.from({ length: maxSteps({ difficulty }) }, (_, i) => shownMultiplier({ difficulty }, i + 1));
  steps += inCode.length;
  if (!same(ladders[difficulty]?.multipliers, inCode)) {
    failures += 1;
    console.log(`FAIL  ladder ${difficulty}: the code and payouts.json differ`);
  }
}
console.log(`reference cases   ${cases.length} cases and ${steps} ladder steps, ${failures} failures`);

process.exit(failures ? 1 : 0);
