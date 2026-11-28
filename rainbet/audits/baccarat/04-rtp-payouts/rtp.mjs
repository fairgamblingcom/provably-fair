// Computes the exact RTP of every bet and side bet; writes enumeration.json and rtp-by-bet.csv. Usage: node rainbet/audits/baccarat/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DECKS, RANKS, SUITS, bankerDraws } from "../../../provably-fair/baccarat.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const table = read("04-rtp-payouts/pay-table.json");

// Exact RTP of every bet. The code deals from a fresh 8-deck shoe without replacement, every order of cards equally
// likely, in the order player, banker, player, banker, then the third cards. Main bets and bonuses: every sequence of
// card values with its exact chance. Pair bets: every combination of the first four cards by rank and suit.
const n0 = 52 * DECKS;
const byValue = Array(10).fill(4 * DECKS); byValue[0] = 16 * DECKS;
const P = { player: 0, banker: 0, tie: 0 };
const bonus = { player_bonus: 0, banker_bonus: 0 };
const t = (a) => a.reduce((s, x) => s + x, 0) % 10;
function deal(seq, prob, left) {
  const s = seq;
  let need = s.length < 4;
  if (!need) {
    const pt = t([s[0], s[2]]), bt = t([s[1], s[3]]);
    if (pt < 8 && bt < 8) {
      if (s.length === 4) need = pt <= 5 || bankerDraws(bt, null);
      else if (s.length === 5 && pt <= 5) need = bankerDraws(bt, s[4]);
    }
  }
  if (need) {
    for (let v = 0; v < 10; v++) if (byValue[v]) { const p = (prob * byValue[v]) / left; byValue[v]--; deal([...s, v], p, left - 1); byValue[v]++; }
    return;
  }
  const pt0 = t([s[0], s[2]]), bt0 = t([s[1], s[3]]);
  const pc = [s[0], s[2]], bc = [s[1], s[3]];
  if (pt0 < 8 && bt0 < 8) { let i = 4; if (pt0 <= 5) pc.push(s[i++]); if (s.length > i) bc.push(s[i]); }
  const pt = t(pc), bt = t(bc);
  const winner = pt > bt ? "player" : bt > pt ? "banker" : "tie";
  P[winner] += prob;
  for (const side of ["player", "banker"]) {
    const tb = table.side[`${side}_bonus`].table;
    const own = side === "player" ? pt0 : bt0, other = side === "player" ? bt0 : pt0;
    let m;
    if (own >= 8 && own === other) m = tb.naturalTie;
    else if (winner !== side) m = 0;
    else if (own >= 8) m = tb.naturalWin;
    else { const margin = Math.abs(pt - bt); m = margin >= 4 ? tb[`winBy${margin}`] : tb.otherwise; }
    bonus[`${side}_bonus`] += prob * m;
  }
}
deal([], 1, n0);
let pPair = 0, bPair = 0, either = 0, perfect = 0;
const ids = SUITS.flatMap((s) => RANKS.map((r) => r + s));
const cnt = Object.fromEntries(ids.map((c) => [c, DECKS]));
for (const a of ids) { const pa = cnt[a] / n0; cnt[a]--;
  for (const b of ids) { if (!cnt[b]) continue; const pb = pa * cnt[b] / (n0 - 1); cnt[b]--;
    for (const c of ids) { if (!cnt[c]) continue; const pc = pb * cnt[c] / (n0 - 2); cnt[c]--;
      for (const d of ids) { if (!cnt[d]) continue; const p = pc * cnt[d] / (n0 - 3);
        const pp = a[0] === c[0], bp = b[0] === d[0];
        if (pp) pPair += p; if (bp) bPair += p; if (pp || bp) either += p; if (a === c || b === d) perfect += p;
      } cnt[c]++; } cnt[b]++; } cnt[a]++; }
const rtp = {
  player: 2 * P.player + P.tie, banker: 1.95 * P.banker + P.tie, tie: 9 * P.tie,
  player_pair: 12 * pPair, banker_pair: 12 * bPair, either_pair: 6 * either, perfect_pair: 26 * perfect,
  player_bonus: bonus.player_bonus, banker_bonus: bonus.banker_bonus,
};
const rows = Object.entries(rtp).map(([bet, x]) => ({ bet, rtp: x, stated: table.statedRtp[bet] ?? null, statedRounded: table.statedRtp[bet] === undefined ? null : Math.round(x * 1e4) / 1e4 === table.statedRtp[bet] }));
writeFileSync(`${audit}04-rtp-payouts/rtp-by-bet.csv`, "bet,rtp,stated,matchesStatedToTwoDecimals\n" + rows.map((r) => [r.bet, r.rtp, r.stated ?? "", r.stated === null ? "" : r.statedRounded].join(",")).join("\n") + "\n");
const best = Math.max(...Object.values(rtp));
// The largest payout one bet can reach within its own limit, against the maximum payout per round.
const L = table.limits;
const largest = { player: L.max * 2, banker: L.max * 1.95, tie: L.tieMax * 9, player_pair: L.sideBetMax * 12, banker_pair: L.sideBetMax * 12, either_pair: L.sideBetMax * 6, perfect_pair: L.sideBetMax * 26, player_bonus: L.sideBetMax * 31, banker_bonus: L.sideBetMax * 31 };
const comboExample = L.max * 2 + L.sideBetMax * 31;
writeFileSync(
  `${audit}04-rtp-payouts/enumeration.json`,
  JSON.stringify({ chances: { ...P, playerPair: pPair, bankerPair: bPair, eitherPair: either, perfectPair: perfect }, rtp, bestBet: best, statedMaxRtpOnGamePage: table.statedMaxRtpOnGamePage, largestPayoutOfOneBetAtItsLimit: largest, anySingleBetAboveMaxPayout: Object.values(largest).some((x) => x > L.maxPayout), exampleRoundAboveMaxPayout: { bets: "player 50,000 that wins by 9 without a natural, plus player bonus 3,000", payout: comboExample } }, null, 2) + "\n",
);
console.log("enumeration       " + rows.map((r) => `${r.bet} ${(r.rtp * 100).toFixed(4)}%${r.stated === null ? "" : r.statedRounded ? " (as stated)" : ` (stated ${(r.stated * 100).toFixed(2)}%)`}`).join(", "));
