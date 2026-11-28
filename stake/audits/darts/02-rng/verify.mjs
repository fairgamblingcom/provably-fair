// Stake Darts, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/darts/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { BOARDS, DIFFICULTIES, enumerate, result } from "../../../provably-fair/darts.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// The page carries the position of the dart with about 16 digits. Two values are the same when they agree to 12.
const close = (a, b) => Math.abs(a - b) < 1e-12;

// Every reference case must reproduce: the seed commitment, the position of the dart as the page draws it, the
// values Stake's calculation page states, the multiplier, the payout and the change of the balance. The page gives
// the rotation anticlockwise from the right, which is 0.25 minus the rotation of the documentation.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const round = result(c.serverSeed, c.clientSeed, c.nonce, c.settings);
  const checks = [];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  checks.push(["dart distance", close(round.distance, c.expected.dart.distance), true]);
  checks.push(["dart rotation", close(0.25 - round.rotation, c.expected.dart.rotation), true]);
  if (c.expected.rotationShown !== undefined) {
    checks.push(["rotation shown", Number(round.rotation.toFixed(3)), c.expected.rotationShown]);
    checks.push(["float shown", Number(round.floats[1].toFixed(3)), c.expected.floatShown]);
    checks.push(["distance shown", Number(round.distance.toFixed(3)), c.expected.distanceShown]);
  }
  if (c.bet) {
    const payout = Number((c.bet.amount * round.multiplier).toFixed(8));
    checks.push(["multiplier", round.multiplier, c.expected.multiplier]);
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

// The boards in the code must be the boards read from the game, and the chance the game states for every payout
// must be the exact chance of its zone, to the four decimals the game shows. Stake cuts 3.3333 % to 3.3330 %.
const exact = DIFFICULTIES.map((difficulty) => enumerate({ difficulty }));
const boards = read("../04-rtp-payouts/payouts.json").boards;
let rows = 0;
DIFFICULTIES.forEach((difficulty, d) => {
  const board = boards[difficulty];
  if (!same(board.radii, BOARDS[difficulty].radii) || board.sectors !== BOARDS[difficulty].sectors) {
    failures += 1;
    console.log(`FAIL  board ${difficulty}: the code and payouts.json differ`);
  }
  for (const row of board.payouts) {
    rows += 1;
    const zone = exact[d].zones.find((z) => z.zone === row.zone);
    const percent = zone.chance * 100;
    if (row.multiplier !== zone.multiplier || Math.abs(percent - row.statedChancePercent) > 0.00035) {
      failures += 1;
      console.log(`FAIL  ${difficulty} ${row.zone}: the game states ${row.multiplier}× at ${row.statedChancePercent} %, exact is ${zone.multiplier}× at ${percent} %`);
    }
  }
});
console.log(`reference cases   ${cases.length} cases, ${DIFFICULTIES.length} boards and ${rows} payouts, ${failures} failures`);

process.exit(failures ? 1 : 0);
