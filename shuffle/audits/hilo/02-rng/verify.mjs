// Proves that every reference case of Shuffle Hilo reproduces, the seed commitment included. Run: node shuffle/audits/hilo/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { CARDS, guesses, isRed, play, rankOf, result, valueOf } from "../../../provably-fair/hilo.mjs";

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
// A card as Shuffle's verifier shows it: the rank and r for a red or b for a black suit.
const inVerifier = (index) => rankOf(index) + (isRed(index) ? "r" : "b");

// Every reference case must reproduce: the cards, the seed commitment, and for the rounds of the session the cards
// Shuffle sent, whether each guess was correct, the multiplier after every guess, what the game stated after every
// choice, the cards and multipliers on the bet record, the cards in Shuffle's verifier, the payout and the balance.
const cases = read("reference-cases.json");
let failures = 0;
let cardsChecked = 0;
// The balance holds more than the eight decimals the game shows, and it came into this session with a part beyond
// the eighth decimal that is not known. [low, high) is the range of that part, in units of 10^-8, that fits every
// balance the game showed. The check fails when no value fits.
let low = [0n, 1n];
let high = [1n, 1n];
let exact = null;
for (const c of cases) {
  const e = c.expected;
  const drawn = result(c.serverSeed, c.clientSeed, c.nonce, { cards: 52 }).cards;
  const checks = [];
  if (e.names) checks.push(["cards", drawn.slice(0, e.cards.length), e.cards], ["names", drawn.slice(0, e.names.length).map((i) => CARDS[i]), e.names]);
  if (e.cardsInVerifier) checks.push(["cards in the verifier", drawn.map(inVerifier), e.cardsInVerifier]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.amount) {
    const cards = drawn.slice(0, c.bet.choices.length);
    cardsChecked += cards.length;
    const outcome = play(c.bet.startCard, cards, c.bet.choices);
    const stake = units(c.amount.toFixed(8));
    const results = outcome.steps.map((s) => (s.choice === "skip" ? "SKIP" : s.multiplier[0] === 0n ? "WRONG_GUESS" : "CORRECT_GUESS"));
    const sent = outcome.steps.map((s) => (s.choice === "skip" ? null : s.multiplier[0] === 0n ? "0" : Number(s.multiplier[0]) / Number(s.multiplier[1])));
    checks.push(["cards", cards, e.cards], ["results", results, e.results], ["choices played", outcome.steps.length, c.bet.choices.length]);
    checks.push(["multipliers sent", sent.map((m) => (typeof m === "number" ? m.toFixed(10) : m)), e.multipliersSent.map((m) => (m === null || m === "0" ? m : Number(m).toFixed(10)))]);
    // What the game stated after a choice: the amount to cash out, and for the card now shown the chance and the
    // multiplier of the two guesses. Before the first correct guess a guess pays 0.99 × 13 / ranks.
    for (const s of e.statedAfterEveryChoice) {
      const step = outcome.steps[s.afterChoice - 1];
      const running = step.multiplier ?? null;
      const base = running ?? [99n, 100n];
      checks.push([`cash-out stated after choice ${s.afterChoice}`, running ? cut([running[0] * stake, running[1] * 10n ** 8n], 8) : "0.00000000", s.cashout]);
      if (s.cardShown !== null) checks.push([`card shown after choice ${s.afterChoice}`, rankOf(step.card), s.cardShown]);
      // On an ace and on a king the guesses have other names. Their chances and multipliers were not read there.
      if (s.higherChance === null) continue;
      const { up, down } = guesses(valueOf(step.card));
      checks.push([`chances stated after choice ${s.afterChoice}`, [((up.ranks / 13) * 100).toFixed(2), ((down.ranks / 13) * 100).toFixed(2)], [s.higherChance, s.lowerChance]]);
      checks.push([`multipliers stated after choice ${s.afterChoice}`, [cut([base[0] * 13n, base[1] * BigInt(up.ranks)], 2), cut([base[0] * 13n, base[1] * BigInt(down.ranks)], 2)], [s.higherPays, s.lowerPays]]);
    }
    const full = outcome.multiplier;
    const payout = [full[0] * stake, full[1]];
    let running = "1.00";
    const onRecord = outcome.steps.map((s) => (running = s.multiplier ? cut(s.multiplier, 2) : running));
    checks.push(["cashed out", !outcome.lost, e.cashedOut], ["multiplier", Number(full[0]) / Number(full[1]), e.multiplier], ["multiplier on the record", Number(cut(full, 2)), e.multiplierOnRecord]);
    checks.push(["ranks on the record", [c.bet.startCard, ...cards].map(rankOf), e.ranksOnRecord], ["multipliers on the record", onRecord, e.multipliersOnRecord]);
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
// The start card of a round must be the last card of the round before.
const session = cases.filter((c) => c.amount);
for (let i = 1; i < session.length; i++) {
  const before = session[i - 1];
  if (session[i].bet.startCard !== before.expected.cards.at(-1)) {
    failures += 1;
    console.log(`FAIL  ${session[i].id}: the start card ${session[i].bet.startCard} is not the last card of the round before`);
  }
}
console.log(`reference cases   ${cases.length} cases and ${cardsChecked} cards drawn in the session, ${failures} failures`);

process.exit(failures ? 1 : 0);
