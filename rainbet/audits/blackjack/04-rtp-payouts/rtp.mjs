// Computes the exact RTP of both side bets and lists the main-bet figures of rtp-main.json; writes enumeration.json and rtp-by-bet.csv. Usage: node rainbet/audits/blackjack/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const table = read("04-rtp-payouts/pay-table.json");
const main = read("04-rtp-payouts/rtp-main.json");

// Exact RTP of the side bets on 8 decks without replacement (52 kinds of card, 8 of each, 416 cards).
// Perfect Pairs: the player's first two cards. 21+3: the player's two cards and the dealer's up card; a straight
// counts the ace high or low.
const kinds = []; for (let r = 0; r < 13; r++) for (let s = 0; s < 4; s++) kinds.push({ r, s, red: s === 1 || s === 2 });
const pp = table.perfectPairs, t3 = table.twentyOnePlusThree;
let ppRtp = 0;
for (const a of kinds) for (const b of kinds) {
  const w = (8 / 416) * ((a === b ? 7 : 8) / 415);
  if (a.r !== b.r) continue;
  ppRtp += w * (1 + (a === b ? pp.perfectPair : a.red === b.red ? pp.colouredPair : pp.mixedPair));
}
const straight = (rs) => { const x = [...rs].sort((p, q) => p - q); if (x[0] + 1 === x[1] && x[1] + 1 === x[2]) return true; return x[0] === 0 && x[1] === 11 && x[2] === 12; };
let t3Rtp = 0;
for (const a of kinds) for (const b of kinds) for (const c of kinds) {
  const nb = a === b ? 7 : 8, nc = 8 - (c === a ? 1 : 0) - (c === b ? 1 : 0);
  const w = (8 / 416) * (nb / 415) * (nc / 414);
  const sameRank = a.r === b.r && b.r === c.r, suited = a.s === b.s && b.s === c.s;
  const m = sameRank && suited ? t3.suitedTrips : sameRank ? t3.threeOfAKind : suited && straight([a.r, b.r, c.r]) ? t3.straightFlush : straight([a.r, b.r, c.r]) ? t3.straight : suited ? t3.flush : -1;
  if (m >= 0) t3Rtp += w * (1 + m);
}
const best = Math.max(...main.basicStrategy.map((x) => x.rtp));
const rows = [
  ["main bet, basic strategy, best rule set", best, table.statedRtp.standard],
  ...main.basicStrategy.map((x) => [`main bet, ${x.rules}`, x.rtp, table.statedRtp.standard]),
  ["Perfect Pairs", ppRtp, table.statedRtp.perfectPairs],
  ["21+3", t3Rtp, table.statedRtp.twentyOnePlusThree],
];
writeFileSync(`${audit}04-rtp-payouts/rtp-by-bet.csv`, "bet,rtp,stated\n" + rows.map((r) => [JSON.stringify(r[0]), r[1], r[2]].join(",")).join("\n") + "\n");
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ perfectPairs: ppRtp, perfectPairsExact: "398/415", twentyOnePlusThree: t3Rtp, mainBestRuleSet: best, mainStated: table.statedRtp.standard, mainShortBy: table.statedRtp.standard - best, moreThan16Cards: main.moreThan16Cards }, null, 2) + "\n");
console.log(`enumeration       Perfect Pairs ${(ppRtp * 100).toFixed(4)}% (stated 95.90), 21+3 ${(t3Rtp * 100).toFixed(4)}% (stated 96.30); main bet at best ${(best * 100).toFixed(4)}% (stated 99.60)`);
