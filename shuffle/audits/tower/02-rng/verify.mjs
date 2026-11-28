// Proves that every reference case of Shuffle Tower reproduces, the seed commitment included. Run: node shuffle/audits/tower/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { DIFFICULTIES, ROWS, multiplier, multiplierFraction, play, result } from "../../../provably-fair/tower.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const units = (text) => BigInt(Math.round(Number(text) * 1e8));
// A positive amount or multiplier cut off after `places` decimals, from its exact fraction.
const cut = ([numerator, denominator], places) => {
  const u = (numerator * 10n ** BigInt(places)) / denominator;
  const text = u.toString().padStart(places + 1, "0");
  return `${text.slice(0, text.length - places)}.${text.slice(text.length - places)}`;
};
const less = (a, b) => a[0] * b[1] < b[0] * a[1];
const add = (a, b) => [a[0] * b[1] + b[0] * a[1], a[1] * b[1]];

// Every reference case must reproduce: the safe tiles of all nine rows, the seed commitment, and for the rounds of
// the session the safe tiles Shuffle sent, the multiplier it sent after every row, what the game stated after every
// row, the tower and the multiplier on the bet record, the safe tiles in Shuffle's verifier, the payout and the
// balance.
const cases = read("reference-cases.json");
let failures = 0;
let multipliersChecked = 0;
// The balance holds more than the eight decimals the game shows, and it came into this session with a part beyond
// the eighth decimal that is not known. [low, high) is the range of that part, in units of 10^-8, that fits every
// balance the game showed. The check fails when no value fits.
let low = [0n, 1n];
let high = [1n, 1n];
let exact = null;
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce, c.bet);
  const e = c.expected;
  const checks = [["safe tiles", r.safeTiles, e.safeTiles]];
  if (e.safeTilesInVerifier) checks.push(["safe tiles in the verifier", r.safeTiles, e.safeTilesInVerifier]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.amount) {
    const { columns } = DIFFICULTIES[c.bet.difficulty];
    const outcome = play(r.safeTiles, c.bet.picks);
    const stake = units(c.amount.toFixed(8));
    e.multipliersSent.forEach((sent, i) => {
      if (i < outcome.rows) {
        multipliersChecked += 1;
        checks.push([`multiplier sent after row ${i + 1}`, Math.abs(Number(sent) - multiplier(c.bet, i + 1)) < 1e-12, true]);
      } else checks.push([`multiplier sent after row ${i + 1}`, sent, "0"]);
    });
    const stated = Array.from({ length: outcome.rows }, (_, i) => {
      const now = multiplierFraction(c.bet, i + 1);
      return { row: i, cashout: cut([now[0] * stake, now[1] * 10n ** 8n], 8), current: cut(now, 2), next: i + 1 < ROWS ? cut(multiplierFraction(c.bet, i + 2), 2) : null };
    });
    const full = outcome.lost ? [0n, 1n] : multiplierFraction(c.bet, outcome.rows);
    const payout = [full[0] * stake, full[1]];
    const poison = r.safeTiles.map((safe) => Array.from({ length: columns }, (_, i) => i).filter((i) => !safe.includes(i)));
    checks.push(["stated after every row", stated, e.statedAfterEveryRow], ["cashed out", !outcome.lost, e.cashedOut], ["tiles picked", outcome.lost ? outcome.rows + 1 : outcome.rows, c.bet.picks.length]);
    checks.push(["multiplier", Math.abs((outcome.lost ? 0 : multiplier(c.bet, outcome.rows)) - e.multiplier) < 1e-12, true], ["multiplier on the record", Number(cut(full, 2)), e.multiplierOnRecord]);
    checks.push(["poison apples on the record", poison, e.poisonOnRecord], ["picks on the record", c.bet.picks, e.picksOnRecord]);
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
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases and ${multipliersChecked} multipliers, ${failures} failures`);

process.exit(failures ? 1 : 0);
