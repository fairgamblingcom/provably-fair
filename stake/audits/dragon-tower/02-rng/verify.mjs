// Stake Dragon Tower, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/dragon-tower/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { DIFFICULTIES, levelsPassed, multiplier, result } from "../../../provably-fair/dragon-tower.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the eggs of all nine levels (in Stake's order where
// its calculation page shows it, otherwise the tower as the game reveals it after the round), how far the picks got,
// the multiplier shown after every level passed and the payout.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { levels } = result(c.serverSeed, c.clientSeed, c.nonce, c.settings);
  const { tiles } = DIFFICULTIES[c.settings.difficulty];
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.expected.levels) checks.push(["levels", levels, c.expected.levels]);
  if (c.expected.tower) checks.push(["tower", levels.map((eggs) => Array.from({ length: tiles }, (_, t) => (eggs.includes(t) ? "E" : ".")).join("")).join(" "), c.expected.tower]);
  if (c.bet) {
    const passed = levelsPassed(levels, c.bet.picks);
    const won = passed === c.bet.picks.length;
    checks.push(["cashed out", won, c.expected.cashedOut]);
    checks.push(["multipliers shown", Array.from({ length: passed }, (_, i) => multiplier(c.settings, i + 1)), c.expected.multipliersShown]);
    checks.push(["payout", won ? Number((c.bet.amount * multiplier(c.settings, passed)).toFixed(8)) : 0, c.expected.payout]);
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
