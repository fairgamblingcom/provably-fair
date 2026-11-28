// Reproduces every round on file and every watched round from its hash, checks the payouts, the chain and the way back to the value Gamdom published. Usage: node gamdom/audits/hilo/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BETS, VALUES, hiLo, previousHash, rankOf, result, serverNumber } from "../../../provably-fair/hilo.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const cases = JSON.parse(readFileSync(`${audit}02-rng/reference-cases.json`, "utf8"));
let failures = 0;
const fail = (what) => {
  failures += 1;
  console.log(`FAIL  ${what}`);
};
const rounds = cases.filter((c) => c.hash);
for (const c of rounds) {
  const { card } = result(c.hash);
  if (card.color !== c.expected.card.color || serverNumber(card) !== c.expected.card.serverNumber) fail(`${c.id}: ${card.color} ${serverNumber(card)}`);
  if (c.bet && BETS[c.bet.area] && (BETS[c.bet.area].wins(card) ? BETS[c.bet.area].multiplier : 0) !== c.expected.multiplierPaid) fail(`${c.id}: paid`);
  if (c.bet && ["hi", "lo"].includes(c.bet.area)) {
    const ref = { color: c.bet.after.color, number: VALUES[c.bet.after.number - 2] };
    const r = rankOf(card);
    const won = r !== null && (c.bet.area === "hi" ? r > rankOf(ref) : r < rankOf(ref));
    // A win pays the multiplier the game shows, 0.99 divided by the chance with two decimals, not the exact one.
    if ((won ? Number(hiLo(ref)[c.bet.area].multiplier.toFixed(2)) : 0) !== c.expected.multiplierPaid) fail(`${c.id}: Hi/Lo paid ${c.expected.multiplierPaid}`);
  }
}
for (let i = 1; i < rounds.length; i++) if (rounds[i].game === rounds[i - 1].game + 1 && previousHash(rounds[i].hash) !== rounds[i - 1].hash) fail(`${rounds[i].id}: not the next hash on the chain`);
// The rounds read along: each card is the one the next announcement names; after a joker the announcement keeps the
// card before it, the card Hi and Lo refer to. Each hash leads to the one before. The Hi and Lo multipliers the game
// showed are 0.99 divided by the chance, with two decimals.
const watched = JSON.parse(readFileSync(`${audit}02-rng/watched-rounds.json`, "utf8"));
let reference = null;
let links = 0;
for (let i = 0; i < watched.rounds.length; i++) {
  const w = watched.rounds[i];
  const { card } = result(w.hash);
  if (card.color !== "joker") reference = card;
  const named = w.nextAnnouncementNames;
  if (named && reference && (named.color !== reference.color || named.number !== serverNumber(reference))) fail(`watched ${w.game}: named ${named.color} ${named.number}`);
  if (i > 0 && watched.rounds[i - 1].game === w.game - 1) {
    links += 1;
    if (previousHash(w.hash) !== watched.rounds[i - 1].hash) fail(`watched ${w.game}: chain`);
  }
}
for (const d of watched.hiLoDisplays) {
  const from = d.hi[2] ? d.hi[2].split("-")[0] : null;
  const to = d.lo[2] ? d.lo[2].split("-").at(-1) : null;
  const ref = from ? VALUES[VALUES.map(String).indexOf(from) - 1] : VALUES[VALUES.map(String).indexOf(to) + 1];
  const m = hiLo({ color: "red", number: ref });
  if (d.hi[2] && d.hi[1] !== `${m.hi.multiplier.toFixed(2)}x`) fail(`Hi after ${ref}: shown ${d.hi[1]}`);
  if (d.lo[2] && d.lo[1] !== `${m.lo.multiplier.toFixed(2)}x`) fail(`Lo after ${ref}: shown ${d.lo[1]}`);
}
console.log(`watched rounds    ${watched.rounds.length} rounds, ${links} links, ${watched.hiLoDisplays.length} Hi/Lo displays`);
const end = cases.find((c) => c.id === "published-chain-end");
let h = end.from;
let s = 0;
while (h !== end.expected.publishedValue && s < 20_000_000) (h = previousHash(h)), (s += 1);
if (s !== end.expected.steps) fail(`published chain end: ${s} steps`);
console.log(`reference cases   ${rounds.length} rounds, ${failures} failures; to the published value ${s} steps`);
process.exit(failures ? 1 : 0);
