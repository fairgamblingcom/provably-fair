// Proves that every reference case of Shuffle Floor is Lava reproduces, the seed commitment included. Run: node shuffle/audits/floor-is-lava/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { DIFFICULTIES, LEVELS, TILES, multiplier, play, result, survivors } from "../../../provably-fair/floor-is-lava.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const units = (text) => BigInt(Math.round(Number(text) * 1e8));
const cut = ([numerator, denominator], places) => {
  const u = (numerator * 10n ** BigInt(places)) / denominator;
  const text = u.toString().padStart(places + 1, "0");
  return `${text.slice(0, text.length - places)}.${text.slice(text.length - places)}`;
};
const less = (a, b) => a[0] * b[1] < b[0] * a[1];
const add = (a, b) => [a[0] * b[1] + b[0] * a[1], a[1] * b[1]];
// Shuffle's verifier writes on every tile its place in the order in which the tiles of a level fall, from 1.
const orderOfTile = (board) => Array.from({ length: TILES }, (_, tile) => board.indexOf(tile) + 1);

// Every reference case must reproduce: the boards as Shuffle's verifier shows them, the seed commitment, and for
// the rounds of the session the tiles Shuffle sent as fallen in every round, the tiles that survive the level,
// whether the round went on or a level was completed, the multiplier after every round, what the game stated, the difficulty and the level on
// the bet record, the payout and the balance.
const cases = read("reference-cases.json");
let failures = 0;
let picksChecked = 0;
// The balance holds more than the eight decimals the game shows, and it came into this session with a part beyond
// the eighth decimal that is not known. [low, high) is the range of that part, in units of 10^-8, that fits every
// balance the game showed. The check fails when no value fits.
let low = [0n, 1n];
let high = [1n, 1n];
let exact = null;
for (const c of cases) {
  const e = c.expected;
  const { boards } = result(c.serverSeed, c.clientSeed, c.nonce);
  const checks = [];
  for (let level = 1; level <= LEVELS; level++) if (e[`orderOfTileLevel${level}`]) checks.push([`level ${level} in the verifier`, orderOfTile(boards[level - 1]), e[`orderOfTileLevel${level}`]]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.amount) {
    const outcome = play(boards, c.bet, c.bet.picks);
    const stake = units(c.amount.toFixed(8));
    picksChecked += outcome.steps.length;
    const sent = outcome.steps.map((s) => ({ level: s.level, tile: s.tile, dropped: s.dropped, status: s.lost ? "LOST" : s.cleared ? "LEVEL_COMPLETE" : "IN_PROGRESS", multiplier: s.lost ? "0" : (Number(s.multiplier[0]) / Number(s.multiplier[1])).toFixed(10) }));
    checks.push(["picks", sent, e.picks.map((p) => ({ ...p, multiplier: p.multiplier === "0" ? "0" : Number(p.multiplier).toFixed(10) }))], ["picks played", outcome.steps.length, c.bet.picks.length]);
    const lastLevel = outcome.steps.at(-1).level;
    if (e.survivorsOfLastLevel) checks.push(["tiles that survive the last level played", survivors(boards[lastLevel], c.bet), e.survivorsOfLastLevel]);
    const safe = outcome.steps.filter((s) => !s.lost);
    for (const s of e.statedAfterEveryRound) {
      const now = safe[s.afterPick - 1].multiplier;
      const { rounds: perLevel } = DIFFICULTIES[c.bet.difficulty];
      const done = s.afterPick;
      const cleared = Math.floor(done / perLevel);
      const [nl, nr] = (done + 1) % perLevel === 0 ? [cleared + 1, 0] : [cleared, (done % perLevel) + 1];
      const next = cleared >= LEVELS ? null : multiplier(c.bet, nl, nr);
      checks.push([`stated after pick ${s.afterPick}`, { cashout: cut([now[0] * stake, now[1] * 10n ** 8n], 8), current: cut(now, 2), next: next === null ? null : (Math.floor(next * 100 + 1e-9) / 100).toFixed(2), levelShown: Math.min(LEVELS, cleared + 1) }, { cashout: s.cashout, current: s.current, next: s.next, levelShown: s.levelShown }]);
    }
    const full = outcome.lost || !safe.length ? [0n, 1n] : safe.at(-1).multiplier;
    const payout = [full[0] * stake, full[1]];
    checks.push(["cashed out", !outcome.lost, e.cashedOut], ["multiplier", Math.abs(Number(full[0]) / Number(full[1]) - e.multiplier) < 1e-12, true], ["multiplier on the record", Number(cut(full, 2)), e.multiplierOnRecord]);
    checks.push(["difficulty on the record", c.bet.difficulty, e.difficultyOnRecord], ["level on the record", lastLevel + 1, e.levelOnRecord]);
    checks.push(["payout", Number(payout[0] / payout[1]) / 1e8, e.payout], ["payout sent", Number(payout[0] / payout[1]) / 1e8, e.payoutSent]);
    exact ??= [units(e.balanceBeforeTheBet), 1n];
    for (const [shown, value] of [[e.balanceBeforeTheBet, exact], [e.balanceAfterTheRound, (exact = add(add(exact, [-stake, 1n]), payout))]]) {
      const least = add([units(shown), 1n], [-value[0], value[1]]);
      const most = add(least, [1n, 1n]);
      if (less(low, least)) low = least;
      if (less(most, high)) high = most;
    }
    checks.push(["a balance that fits everything shown so far", less(low, high), true]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got).slice(0, 300)}, want ${JSON.stringify(want).slice(0, 300)}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases and ${picksChecked} picks, ${failures} failures`);

process.exit(failures ? 1 : 0);
