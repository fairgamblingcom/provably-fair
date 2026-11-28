// Stake Keno, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/keno/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { DRAWS, PAYOUTS, RISKS, hits, multiplier, result } from "../../../provably-fair/keno.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the drawn numbers in the order Stake shows them (or,
// where only the board is on a screenshot, the set of drawn numbers), the number of hits and the payout. A payout on
// screen is the bet amount times the multiplier, shown with 8 decimals.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { drawn } = result(c.serverSeed, c.clientSeed, c.nonce);
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.expected.drawn) checks.push(["drawn", drawn, c.expected.drawn]);
  if (c.expected.drawnOnBoard) checks.push(["drawn on board", [...drawn].sort((a, b) => a - b), c.expected.drawnOnBoard]);
  if (c.bet) {
    const hitCount = hits(drawn, c.bet.picks);
    const settings = { risk: c.settings.risk, picks: c.bet.picks.length };
    checks.push(["hits", hitCount, c.expected.hits]);
    if (c.expected.multiplier !== undefined) checks.push(["multiplier", multiplier(settings, hitCount), c.expected.multiplier]);
    if (c.expected.payout !== undefined) checks.push(["payout", Number((c.bet.amount * multiplier(settings, hitCount)).toFixed(8)), c.expected.payout]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}

// The tables in the code must be the tables read from the game, each of which names its screenshot.
const tables = read("../04-rtp-payouts/payouts.json").tables;
const settings = RISKS.flatMap((risk) => Array.from({ length: DRAWS }, (_, i) => ({ risk, picks: i + 1 })));
for (const { risk, picks } of settings) {
  if (!same(tables[risk]?.[picks]?.multipliers, PAYOUTS[risk][picks])) {
    failures += 1;
    console.log(`FAIL  table ${risk} ${picks}: the code and payouts.json differ`);
  }
}
console.log(`reference cases   ${cases.length} cases and ${settings.length} tables, ${failures} failures`);

process.exit(failures ? 1 : 0);
