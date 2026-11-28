// Stake Wheel, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/wheel/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { RISKS, SEGMENTS, enumerate, result } from "../../../provably-fair/wheel.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the segment where Stake showed it, the multiplier and
// the payout. A payout on screen is the bet amount times the multiplier, shown with 8 decimals.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { index, multiplier } = result(c.serverSeed, c.clientSeed, c.nonce, c.settings);
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.expected.index !== undefined) checks.push(["index", index, c.expected.index]);
  if (c.expected.multiplier !== undefined) checks.push(["multiplier", multiplier, c.expected.multiplier]);
  if (c.expected.payout !== undefined) checks.push(["payout", Number((c.bet.amount * multiplier).toFixed(8)), c.expected.payout]);
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}

// The game states for every multiplier of a setting how many segments carry it. These counts, read from the game,
// must be the counts in the tables of the code.
const settings = SEGMENTS.flatMap((segments) => RISKS.map((risk) => ({ segments, risk })));
const exact = settings.map(enumerate);
const stated = read("../04-rtp-payouts/payouts.json").stated;
for (const e of exact) {
  const inCode = Object.fromEntries(e.multipliers.map((m) => [m.multiplier.toFixed(2), m.segments]));
  if (!same(stated[e.risk]?.[e.segments]?.segmentsByMultiplier, inCode)) {
    failures += 1;
    console.log(`FAIL  table ${e.risk} ${e.segments}: the game states other segment counts than the code has`);
  }
}
console.log(`reference cases   ${cases.length} cases and ${settings.length} tables, ${failures} failures`);

process.exit(failures ? 1 : 0);
