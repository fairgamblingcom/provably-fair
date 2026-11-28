// Stake Bars, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/bars/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { DIFFICULTIES, TABLES, result, shownOnBar, totalMultiplier } from "../../../provably-fair/bars.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the value the game showed on each of the 30 bars (the
// multiplier of the bar divided by the number of picks, cut to two decimals), the total multiplier, the payout and
// the change of the balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const round = result(c.serverSeed, c.clientSeed, c.nonce, c.settings);
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.expected.firstBars) checks.push(["first bars", round.multipliers.slice(0, c.expected.firstBars.length), c.expected.firstBars]);
  if (c.bet) {
    const total = totalMultiplier(round.multipliers, c.bet.picks);
    const payout = Number((c.bet.amount * total).toFixed(8));
    checks.push(["shown on bars", round.multipliers.map((m) => shownOnBar(m, c.bet.picks.length)), c.expected.shownOnBars]);
    checks.push(["multiplier shown", Math.abs(total - c.expected.multiplierShown) <= 0.005000001, true]);
    checks.push(["payout", payout, c.expected.payout]);
    checks.push(["balance change", Math.abs(payout - c.bet.amount - c.expected.balanceChange) < 1.5e-8, true]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
// The tables in the code must be the tables read from the game, and with more than one bar picked the game must
// show the multipliers of one bar divided by the number of picks.
const payouts = read("../04-rtp-payouts/payouts.json");
let rows = 0;
for (const difficulty of DIFFICULTIES) {
  rows += TABLES[difficulty].length;
  if (!same(payouts.tables[difficulty].map((r) => [r.multiplier, Math.round(r.statedChancePercent * 10000)]), TABLES[difficulty])) {
    failures += 1;
    console.log(`FAIL  table ${difficulty}: the code and payouts.json differ`);
  }
}
for (const [picks, entry] of Object.entries(payouts.shownWithMoreBars)) {
  if (!same(TABLES[entry.difficulty].map(([m]) => shownOnBar(m, Number(picks))), entry.shown)) {
    failures += 1;
    console.log(`FAIL  ${entry.difficulty} with ${picks} bars: the game shows ${entry.shown}`);
  }
}
console.log(`reference cases   ${cases.length} cases and ${DIFFICULTIES.length} tables with ${rows} rows, ${failures} failures`);

process.exit(failures ? 1 : 0);
