// Stake Tome of Life, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/tome-of-life/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { LINES, PAYS, REELS, SCATTER_PAYS, grid, quickSpin, result, stops } from "../../../provably-fair/tome-of-life.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
// Stake sends multipliers as floating point numbers, for example 0.30000000000000004 for three times 0.1.
const close = (a, b) => Math.abs(a - b) < 1e-6;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the reel stops of every round, and for every bet of
// the session every winning line with its symbol, its number of symbols and its multiplier, the multiplier of the
// scatters, the multiplier of every round, the running total, the free spins left, the payout and the change of the
// balance. The short way to compute a round, used in the simulation, must give the same multiplier.
const cases = read("reference-cases.json");
let failures = 0;
const fail = (id, what, got, want) => {
  failures += 1;
  console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
for (const c of cases) {
  if (c.serverSeedHash && sha256Hex(c.serverSeed) !== c.serverSeedHash) fail(c.id, "hash", sha256Hex(c.serverSeed), c.serverSeedHash);
  if (!c.bet) {
    const stopList = stops(c.serverSeed, c.clientSeed, c.nonce, c.round);
    if (!same(stopList, c.expected.stops)) fail(c.id, "stops", stopList, c.expected.stops);
    if (c.expected.middleRow && !same(grid(stopList)[1], c.expected.middleRow)) fail(c.id, "middle row", grid(stopList)[1], c.expected.middleRow);
    continue;
  }
  const bought = c.bet.bought === true;
  const game = result(c.serverSeed, c.clientSeed, c.nonce, { lines: c.bet.lines, bought });
  const want = c.expected;
  if (game.rounds.length !== want.rounds.length) fail(c.id, "rounds", game.rounds.length, want.rounds.length);
  else
    game.rounds.forEach((round, i) => {
      const w = want.rounds[i];
      const id = `${c.id} round ${i}`;
      const free = bought || i > 0;
      if (!same(round.stops, w.stops)) fail(id, "stops", round.stops, w.stops);
      const lines = round.paylines.map((p) => [p.line, p.symbol, p.hits]);
      if (!same(lines, w.paylines.map((p) => [p.line, p.symbol, p.hits])) || !round.paylines.every((p, k) => close(p.multiplier, w.paylines[k].multiplier))) fail(id, "winning lines", round.paylines, w.paylines);
      if (!close(round.scatterMultiplier, w.scatterMultiplier)) fail(id, "scatters", round.scatterMultiplier, w.scatterMultiplier);
      if (!close(round.roundMultiplier, w.roundMultiplier)) fail(id, "round multiplier", round.roundMultiplier, w.roundMultiplier);
      if (!close(round.totalMultiplier, w.totalMultiplier)) fail(id, "running total", round.totalMultiplier, w.totalMultiplier);
      if (round.bonusRemaining !== w.bonusRemaining) fail(id, "free spins left", round.bonusRemaining, w.bonusRemaining);
      if (!close(quickSpin(round.stops, c.bet.lines, free).multiplier, w.roundMultiplier)) fail(id, "short computation", quickSpin(round.stops, c.bet.lines, free).multiplier, w.roundMultiplier);
      if (want.roundMultipliersOnRecord && Number(round.roundMultiplier.toFixed(2)) !== want.roundMultipliersOnRecord[i]) fail(id, "round multiplier on the record", round.roundMultiplier, want.roundMultipliersOnRecord[i]);
    });
  // A bought bonus is paid for with its price. Its payout is the bet times the total of its rounds.
  const stake = bought ? c.bet.price : c.bet.amount;
  const payout = Number((c.bet.amount * game.multiplier).toFixed(8));
  const multiplier = bought ? (game.multiplier * c.bet.amount) / c.bet.price : game.multiplier;
  if (!close(multiplier, want.multiplier)) fail(c.id, "multiplier", multiplier, want.multiplier);
  if (Number(multiplier.toFixed(2)) !== want.multiplierOnRecord) fail(c.id, "multiplier on the record", multiplier, want.multiplierOnRecord);
  if (payout !== want.payout) fail(c.id, "payout", payout, want.payout);
  if (Number((payout - stake).toFixed(8)) !== want.balanceChange) fail(c.id, "balance change", Number((payout - stake).toFixed(8)), want.balanceChange);
  if (want.linesOnRecord !== undefined && want.linesOnRecord !== c.bet.lines) fail(c.id, "lines on the record", c.bet.lines, want.linesOnRecord);
}

// The reels, the lines and the pay table in the code must be the ones read from Stake.
const table = read("../04-rtp-payouts/payouts.json");
if (!same(table.reels, REELS)) fail("reels", "code and payouts.json", "differ", "equal");
if (!same(table.lines.map((l) => l.rows), LINES) || !table.lines.every((l, i) => l.line === i + 1)) fail("lines", "code and payouts.json", "differ", "equal");
for (const row of table.payTable) {
  const inCode = row.symbol === "scatter" ? Object.fromEntries([2, 3, 4, 5].map((k) => [k, SCATTER_PAYS[k]])) : Object.fromEntries([2, 3, 4, 5].filter((k) => PAYS[row.symbol][k] > 0).map((k) => [k, PAYS[row.symbol][k] / 20]));
  if (!same(inCode, row.inGame)) fail("pay table", row.symbol, inCode, row.inGame);
}
console.log(`reference cases   ${cases.length} cases, ${REELS.length} reels, ${LINES.length} lines and ${table.payTable.length} symbols of the pay table, ${failures} failures`);

process.exit(failures ? 1 : 0);
