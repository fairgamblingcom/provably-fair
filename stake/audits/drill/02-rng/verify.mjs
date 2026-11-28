// Stake Drill, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/drill/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { result, statedChance, wins } from "../../../provably-fair/drill.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the multiplier of each of the three drills as Stake
// showed it, win or loss, the win chance the game stated and the payout. Stake shows a multiplier cut to two
// decimals, and on its calculation page a very high one without decimals.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const round = result(c.serverSeed, c.clientSeed, c.nonce);
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  checks.push(["multipliers shown", round.shown.map((m, i) => (c.expected.shown[i] === null ? null : m)), c.expected.shown]);
  if (c.expected.shownWithoutDecimals) checks.push(["multipliers without decimals", round.multipliers.map((m, i) => (c.expected.shownWithoutDecimals[i] === null ? null : Math.floor(m))), c.expected.shownWithoutDecimals]);
  if (c.bet) {
    const won = wins(round.multipliers, c.bet);
    checks.push(["win", won, c.expected.win]);
    checks.push(["stated chance", Number(statedChance(c.bet.target).toFixed(8)), c.expected.statedChancePercent]);
    checks.push(["payout", won ? Number((c.bet.amount * c.bet.target).toFixed(8)) : 0, c.expected.payout]);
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
