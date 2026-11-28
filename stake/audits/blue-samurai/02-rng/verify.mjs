// Stake Blue Samurai, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/blue-samurai/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { LINES, PAYS, POSITIONS, SPECIAL_PAYS, SPECIAL_POSITIONS, WEIGHTS, result, roundFloats, symbolOf } from "../../../provably-fair/blue-samurai.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const close = (a, b) => Math.abs(a - b) < 1e-9;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the floats of the rounds Stake's calculation page
// shows, and for every bet of the session the kind of every round, every symbol on the board, every winning line
// with its symbol and its multiplier, the multiplier of every round, the payout and the change of the balance.
const cases = read("reference-cases.json");
let failures = 0;
const fail = (id, what, got, want) => {
  failures += 1;
  console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
for (const c of cases) {
  if (c.serverSeedHash && sha256Hex(c.serverSeed) !== c.serverSeedHash) fail(c.id, "hash", sha256Hex(c.serverSeed), c.serverSeedHash);
  if (!c.bet) {
    // Round r after n special rounds starts after 18 floats for each of the other rounds and 12 for each special one.
    const before = POSITIONS * (c.round - c.specialRoundsBefore) + SPECIAL_POSITIONS * c.specialRoundsBefore;
    const list = roundFloats(c.serverSeed, c.clientSeed, c.nonce, before, c.special);
    if (!same(list, c.expected.floats)) fail(c.id, "floats", list, c.expected.floats);
    if (c.expected.firstSymbol && symbolOf(list[0], "outer") !== c.expected.firstSymbol) fail(c.id, "first symbol", symbolOf(list[0], "outer"), c.expected.firstSymbol);
    continue;
  }
  const game = result(c.serverSeed, c.clientSeed, c.nonce);
  const want = c.expected;
  if (game.rounds.length !== want.rounds.length) fail(c.id, "rounds", game.rounds.length, want.rounds.length);
  else {
    let specialBefore = 0;
    game.rounds.forEach((round, i) => {
      const w = want.rounds[i];
      const id = `${c.id} round ${i}`;
      if (round.type !== w.type) fail(id, "kind of round", round.type, w.type);
      if (!same(round.view, w.view)) fail(id, "board", round.view, w.view);
      if (!close(round.spinMultiplier, w.spinMultiplier)) fail(id, "multiplier", round.spinMultiplier, w.spinMultiplier);
      if (w.paylines && (!same(round.paylines.map((p) => [p.line, p.symbol]), w.paylines.map((p) => [p.line, p.symbol])) || !round.paylines.every((p, k) => close(p.multiplier, w.paylines[k].multiplier)))) fail(id, "winning lines", round.paylines, w.paylines);
      // The bet record shows what a round added: its own multiplier, or for a special round the rise since the one before.
      if (want.roundMultipliersOnRecord) {
        const added = round.type === "special" ? round.spinMultiplier - specialBefore : round.spinMultiplier;
        if (Number(added.toFixed(2)) !== want.roundMultipliersOnRecord[i]) fail(id, "round multiplier on the record", added, want.roundMultipliersOnRecord[i]);
      }
      specialBefore = round.type === "special" ? round.spinMultiplier : 0;
    });
  }
  const payout = Number((c.bet.amount * game.multiplier).toFixed(8));
  if (!close(game.multiplier, want.multiplier)) fail(c.id, "multiplier", game.multiplier, want.multiplier);
  if (Number(game.multiplier.toFixed(2)) !== want.multiplierListed) fail(c.id, "multiplier in the bet list", game.multiplier, want.multiplierListed);
  if (want.multiplierOnRecord !== undefined && Number(game.multiplier.toFixed(2)) !== want.multiplierOnRecord) fail(c.id, "multiplier on the record", game.multiplier, want.multiplierOnRecord);
  if (payout !== want.payout) fail(c.id, "payout", payout, want.payout);
  if (Number((payout - c.bet.amount).toFixed(8)) !== want.balanceChange) fail(c.id, "balance change", Number((payout - c.bet.amount).toFixed(8)), want.balanceChange);
}

// The chances, the lines and the pay tables in the code must be the ones read from Stake, and the code must name
// the same symbol as Stake's lookup for every float that was looked up.
const table = read("../04-rtp-payouts/payouts.json");
if (!same(table.chances, WEIGHTS)) fail("chances", "code and payouts.json", "differ", "equal");
if (!same(table.lines.map((l) => l.rows), LINES) || !table.lines.every((l, i) => l.line === i + 1)) fail("lines", "code and payouts.json", "differ", "equal");
if (!same(table.payTables.regular, PAYS.regular) || !same(table.payTables.bonus, PAYS.bonus)) fail("pay tables", "code and payouts.json", "differ", "equal");
if (!same(Object.values(table.payTables.special), SPECIAL_PAYS.slice(1))) fail("special pay table", "code and payouts.json", SPECIAL_PAYS.slice(1), Object.values(table.payTables.special));
for (const l of table.lookups) if (symbolOf(Number(l.float), l.reel) !== l.symbol) fail("lookup", `${l.float} on an ${l.reel} reel`, symbolOf(Number(l.float), l.reel), l.symbol);
console.log(`reference cases   ${cases.length} cases, ${table.lookups.length} symbol lookups, ${LINES.length} lines and 3 pay tables, ${failures} failures`);

process.exit(failures ? 1 : 0);
