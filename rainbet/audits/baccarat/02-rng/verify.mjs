// Proves the seed commitment and reproduces every card, total, winner and payout of the session. Usage: node rainbet/audits/baccarat/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { handTotal, result } from "../../../provably-fair/baccarat.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const table = read("04-rtp-payouts/pay-table.json");

// The multiplier (stake included) a bet returns for one dealt round.
function multiplierOf(selection, r) {
  const [p1, p2] = r.playerCards, [b1, b2] = r.bankerCards;
  const pPair = p1[0] === p2[0], bPair = b1[0] === b2[0];
  if (table.main[selection]) {
    if (r.winner === "tie") return selection === "tie" ? table.main.tie.multiplier : 1;
    return r.winner === selection ? table.main[selection].multiplier : 0;
  }
  if (selection === "player_pair") return pPair ? 12 : 0;
  if (selection === "banker_pair") return bPair ? 12 : 0;
  if (selection === "either_pair") return pPair || bPair ? 6 : 0;
  if (selection === "perfect_pair") return p1 === p2 || b1 === b2 ? 26 : 0;
  const side = selection === "player_bonus" ? "player" : "banker";
  const t = table.side[selection].table;
  const p2t = handTotal([p1, p2]), b2t = handTotal([b1, b2]);
  const own = side === "player" ? p2t : b2t, other = side === "player" ? b2t : p2t;
  if (own >= 8 && own === other) return t.naturalTie;
  if (r.winner !== side) return 0;
  if (own >= 8) return t.naturalWin;
  const margin = Math.abs(r.playerTotal - r.bankerTotal);
  return margin >= 4 ? t[`winBy${margin}`] : t.otherwise;
}

// Reference cases: the seed commitment, every card in deal order, the totals, the winner and the payout of every
// wager of the round.
const cases = read("02-rng/reference-cases.json");
let failures = 0;
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  if (e.verifier) {
    const ranks = (cards) => cards.map((x) => (x[0] === "T" ? "10" : x[0])).sort();
    const got = { player: ranks(r.playerCards), banker: ranks(r.bankerCards), playerTotal: r.playerTotal, bankerTotal: r.bankerTotal, winner: r.winner };
    const want = { player: [...e.verifier.player].sort(), banker: [...e.verifier.banker].sort(), playerTotal: e.verifier.playerTotal, bankerTotal: e.verifier.bankerTotal, winner: e.verifier.winner };
    if (!same(got, want)) { failures += 1; console.log(`FAIL  ${c.id} verifier: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); }
    continue;
  }
  const checks = [["player cards", r.playerCards, e.playerCards], ["banker cards", r.bankerCards, e.bankerCards]];
  if (e.winner) checks.push(["totals", [r.playerTotal, r.bankerTotal], [e.playerTotal, e.bankerTotal]], ["winner", r.winner, e.winner], ["natural", r.isNatural, e.isNatural]);
  for (const w of e.wagers ?? []) checks.push([`payout ${w.selection}`, Math.round(w.amount * multiplierOf(w.selection, r) * 1e6) / 1e6, w.payout]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);

if (failures) process.exit(1);
