// Stake Hilo, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/hilo/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { RANKS, RETURN, guesses, play, result } from "../../../provably-fair/hilo.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const rankOfCard = (card) => RANKS.indexOf(card.slice(1)) + 1;

// Every reference case must reproduce: the seed commitment, the cards in the order they are drawn, whether the
// game was cashed out, the total profit the game showed after every step, the payout and the change of the balance.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const round = result(c.serverSeed, c.clientSeed, c.nonce, c.expected.cards.length);
  const checks = [["cards", round.cards, c.expected.cards]];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    const game = play(rankOfCard(c.bet.startCard), round.ranks, c.bet.actions);
    const payout = game.lost ? 0 : Number((c.bet.amount * game.multiplier).toFixed(8));
    checks.push(["cashed out", !game.lost, c.expected.cashedOut]);
    checks.push(["profits shown", game.steps.filter((s) => s.multiplier > 0).map((s) => Number((c.bet.amount * s.multiplier - c.bet.amount).toFixed(8))), c.expected.profitsShown]);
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
// The chances and multipliers the game showed for a card must follow from the rule in the code.
const shown = read("../04-rtp-payouts/payouts.json").shown;
for (const row of shown) {
  for (const guess of ["higher", "lower"]) {
    const winning = guesses(RANKS.indexOf(row.card) + 1)[guess].length;
    const chance = Number(((winning / 13) * 100).toFixed(2));
    const multiplier = (RETURN * 13) / winning;
    if (chance !== row[guess].chancePercent || Math.abs(multiplier - row[guess].multiplier) > 0.005000001) {
      failures += 1;
      console.log(`FAIL  ${row.card} ${guess}: the game shows ${row[guess].chancePercent} % at ${row[guess].multiplier}×, the rule gives ${chance} % at ${multiplier}×`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases and ${shown.length * 2} shown guesses, ${failures} failures`);

process.exit(failures ? 1 : 0);
