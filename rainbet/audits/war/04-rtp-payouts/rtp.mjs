// Computes the exact chances of the tie chains and the RTP of the main bet and both side bets; writes enumeration.json and rtp-by-bet.csv. Usage: node rainbet/audits/war/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const table = read("04-rtp-payouts/pay-table.json");

// Exact chances. Burned cards are never seen and every order of the shoe is equally likely, so only the shown pairs
// matter: each pair is two cards drawn without replacement from what the earlier shown pairs left. A tie is a pair of
// the same rank; a coloured tie is a tie of the same colour. The chain goes on while the pairs tie, up to four ties.
const N = 416;
const chain = {}; // pattern of ties ("t" plain tie, "C" coloured tie) -> chance that the chain is exactly that
function walk(shown, pattern, p) {
  const n = N - shown.length;
  let tie = 0;
  if (pattern.length < 4) for (let r = 0; r < 13; r++) for (const c of [0, 1]) {
    const sameCol = 16 - shown.filter((x) => x[0] === r && x[1] === c).length;
    const otherCol = 16 - shown.filter((x) => x[0] === r && x[1] !== c).length;
    if (sameCol <= 0) continue;
    const p1 = sameCol / n, ps = (sameCol - 1) / (n - 1), po = otherCol / (n - 1);
    if (ps > 0) { tie += p1 * ps; walk([...shown, [r, c], [r, c]], pattern + "C", p * p1 * ps); }
    if (po > 0) { tie += p1 * po; walk([...shown, [r, c], [r, 1 - c]], pattern + "t", p * p1 * po); }
  }
  chain[pattern] = (chain[pattern] ?? 0) + p * (pattern.length < 4 ? 1 - tie : 1);
}
walk([], "", 1);
const sum = (f) => Object.entries(chain).filter(([k]) => f(k)).reduce((a, [, v]) => a + v, 0);
const tiesExactly = [1, 2, 3, 4].map((k) => sum((x) => x.length === k));
const colouredExactly = [1, 2, 3, 4].map((k) => sum((x) => [...x].filter((y) => y === "C").length === k));
const atLeast = [0, 1, 2, 3, 4].map((k) => sum((x) => x.length >= k));

// Main bet, always to war: a first deal without a tie pays 2 or 0 on a stake of 1; after a tie the stake is 2 and a war
// pays 3 (win) or 0 (loss); a tie in a war goes to the next war without a new raise (rules: "four consecutive ties pay a
// 10:1 bonus on the main bet and end the game"); the fourth tie pays 1 + 10 + 1 = 12.
const outcomes = [
  { stake: 1, payout: 2, p: (1 - atLeast[1]) / 2 }, { stake: 1, payout: 0, p: (1 - atLeast[1]) / 2 },
  { stake: 2, payout: 3, p: (atLeast[1] - atLeast[4]) / 2 }, { stake: 2, payout: 0, p: (atLeast[1] - atLeast[4]) / 2 },
  { stake: 2, payout: 12, p: atLeast[4] },
];
const ePay = outcomes.reduce((a, o) => a + o.p * o.payout, 0), eStake = outcomes.reduce((a, o) => a + o.p * o.stake, 0);
const main = { perStaked: ePay / eStake, perMainBet: 1 + (ePay - eStake), surrenderPerMainBet: 1 - atLeast[1] / 2 };
const sideRtp = (chances, pays) => chances.reduce((a, p, i) => a + p * (pays[i] + 1), 0);
const tiePays = table.tieSideBet.map((x) => x.pays), colPays = table.colouredTieSideBet.map((x) => x.pays);
const side = { tie: sideRtp(tiesExactly, tiePays), colouredTie: sideRtp(colouredExactly, colPays), tieIfSurrender: atLeast[1] * (tiePays[0] + 1) };
// The maximum payout caps one round's return at 1,100,000. At the highest side bet of 10,000 the side bets pay at most 110x.
const capX = table.maxPayout / table.betLimits.sideMax;
const sideAtMax = { tie: tiesExactly.reduce((a, p, i) => a + p * Math.min(tiePays[i] + 1, capX), 0), colouredTie: colouredExactly.reduce((a, p, i) => a + p * Math.min(colPays[i] + 1, capX), 0) };
const mainCapX = table.maxPayout / table.betLimits.max; // 11x of the main bet; the four-tie payout of 12 is the only one above
const mainAtMax = (ePay - atLeast[4] * (12 - Math.min(12, mainCapX))) / eStake;
const published = { tie: table.tieSideBet.map((x) => x.chance), colouredTie: table.colouredTieSideBet.map((x) => x.chance) };
const maxDiff = Math.max(...published.tie.map((p, i) => Math.abs(p - tiesExactly[i])), ...published.colouredTie.map((p, i) => Math.abs(p - colouredExactly[i])));
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({
  chanceOfATie: atLeast[1], chanceOfTiesInARow: atLeast.slice(1), tieSideBetChances: tiesExactly, colouredTieSideBetChances: colouredExactly,
  publishedChances: published, largestDifferenceToPublished: maxDiff,
  main: { ...main, stated: table.statedRtp.main, atHighestBet: mainAtMax, note: "perStaked counts the raise as staked, perMainBet counts only the main bet" },
  sideBets: { tie: side.tie, colouredTie: side.colouredTie, stated: { tie: table.statedRtp.tie, colouredTie: table.statedRtp.colouredTie }, atHighestSideBet: sideAtMax, tieIfThePlayerSurrendersOnTheFirstTie: side.tieIfSurrender },
}, null, 2) + "\n");
writeFileSync(`${audit}04-rtp-payouts/rtp-by-bet.csv`, "bet,rtp,stated,rtpAtHighestBet\n" + [["main per amount staked", main.perStaked, table.statedRtp.main, mainAtMax], ["main per main bet", main.perMainBet, "", ""], ["main with surrender on every tie per main bet", main.surrenderPerMainBet, "", ""], ["tie side bet", side.tie, table.statedRtp.tie, sideAtMax.tie], ["coloured tie side bet", side.colouredTie, table.statedRtp.colouredTie, sideAtMax.colouredTie]].map((r) => r.join(",")).join("\n") + "\n");
const pc = (x) => (x * 100).toFixed(4) + "%";
console.log(`enumeration       main ${pc(main.perStaked)} per amount staked (${pc(main.perMainBet)} per main bet, surrender ${pc(main.surrenderPerMainBet)}); tie ${pc(side.tie)}, coloured tie ${pc(side.colouredTie)}; published chances within ${maxDiff.toExponential(2)}; at the highest side bet tie ${pc(sideAtMax.tie)}, coloured tie ${pc(sideAtMax.colouredTie)}`);
