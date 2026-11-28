// Proves the Groomer's Van commitments, every grid, tumble and win of session 1, and the bought bonus and further spin of session 2. Run: node duel/audits/groomers-van/02-rng/verify.mjs
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { bonusGame, evaluate, grid, outcomeIndex, reelWeightsOf, symbolOrder, tumble } from "../../../provably-fair/groomers-van.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
let failures = 0;
const check = (id, what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
};

// Session 1: 15 paid spins. Every grid and tumble against the server's answers, the wins, and the balances.
const config = read("04-rtp-payouts/slot-config.json").config;
const W = reelWeightsOf(config, "base_game");
const names = symbolOrder(config, "base_game");
const session = read("02-rng/spins.json");
const { serverSeed, clientSeed } = session;
check("seed", "hash", createHash("sha256").update(Buffer.from(serverSeed, "hex")).digest("hex"), session.serverSeedHash);
let views = 0, multipliers = 0, previousTotal = null;
for (const s of session.spins) {
  let cur = grid(serverSeed, clientSeed, s.nonce, 0, 0, W).grid.map((reel) => reel.map((i) => names[i]));
  let total = 0;
  s.rounds.forEach((round, k) => {
    if (k > 0) {
      const removed = evaluate(cur).removed;
      cur = tumble(cur, removed, grid(serverSeed, clientSeed, s.nonce, 0, k, W).grid.map((reel) => reel.map((i) => names[i])));
    }
    check(`spin ${s.spin} round ${k}`, "view", cur, round.view.map((reel) => reel.map((x) => x.symbol)));
    views += 1;
    const e = evaluate(cur);
    check(`spin ${s.spin} round ${k}`, "wins", e.wins.map((w) => `${w.symbol} ${w.count} ${w.multiplier}`).sort(), round.paylines.map((p) => `${p.symbol} ${p.count} ${p.multiplier}`).sort());
    const removedByServer = round.view.flatMap((reel, c) => reel.map((x, r) => (x.removedOnRound === k + 1 ? c * reel.length + r : null))).filter((x) => x !== null).sort((a, b) => a - b);
    check(`spin ${s.spin} round ${k}`, "removed", [...e.removed].sort((a, b) => a - b), removedByServer);
    total += e.wins.reduce((a, w) => a + w.multiplier, 0);
  });
  check(`spin ${s.spin}`, "total multiplier", Number(total.toFixed(4)), Number(s.totalMultiplier));
  check(`spin ${s.spin}`, "no more tumbles after the last round", evaluate(cur).wins.length, 0);
  multipliers += total;
  // The stake leaves the balance with the first frame; a win arrives with the second.
  const stakeFrame = s.balanceFrames[0];
  const sum = (b) => Number(b.uncashoutable_balance) + Number(b.cashoutable_balance);
  if (previousTotal !== null) check(`spin ${s.spin}`, "stake taken", (previousTotal - sum(stakeFrame)).toFixed(10), Number(s.betAmountUsdt).toFixed(10));
  const end = s.balanceFrames.at(-1);
  check(`spin ${s.spin}`, "payout in USDT", (sum(end) - sum(stakeFrame)).toFixed(10), (total * Number(s.betAmountUsdt)).toFixed(10));
  previousTotal = sum(end);
}
console.log(`session 1         ${session.spins.length} spins, ${views} grids and tumbles, total multiplier ${multipliers.toFixed(2)}, ${failures} failures`);

// Session 2: a bought bonus (nonce 0) and one further spin (nonce 1).
const WB = reelWeightsOf(config, "bonus_game");
const namesB = symbolOrder(config, "bonus_game");
const meta = config.features[0].metadata;
const multList = Object.entries(meta.multiplier_values).flatMap(([v, w]) => Array(w).fill(Number(v)));
const s2 = read("02-rng/bonus-session.json");
const failuresBefore = failures;
check("session 2", "hash", createHash("sha256").update(Buffer.from(s2.serverSeed, "hex")).digest("hex"), s2.serverSeedHash);
// The trigger spin of the bought bonus: 4 bonus symbols, which pay 3x, and 10 free spins.
const trig = s2.buy.triggerView;
check("buy", "bonus symbols in the trigger grid", trig.flat().filter((x) => x === "bonus").length, s2.buy.scatterCount);
check("buy", "their places", trig.flatMap((reel, c) => reel.map((x, r) => (x === "bonus" ? c * 5 + r : null))).filter((x) => x !== null), s2.buy.scatterPositions);
check("buy", "scatter pay", evaluate(trig).wins.map((w) => `${w.symbol} ${w.count} ${w.multiplier}`), ["bonus 4 3"]);
check("buy", "free spins for 4 bonus symbols", meta.scatter_rewards[s2.buy.scatterCount], s2.buy.freeSpinsAwarded);
check("buy", "scatter payout", (Number(s2.buy.stake) * 3).toFixed(2), Number(s2.buy.scatterPayout).toFixed(2));
// The free spins: round index 0 to 9 of the outcome of nonce 0, bonus weights. Every tumble of every round against the
// record's Verify tab, the win of every round against the record's calculated multiplier.
const outcome2 = outcomeIndex(s2.serverSeed, s2.clientSeed, s2.buy.nonce);
const cell = (x) => `${x.s ?? x.symbol}${(x.m ?? x.multiplier) ? "*" + (x.m ?? x.multiplier) : ""}`;
let fsViews = 0, fsTotal = 0;
const b = bonusGame(outcome2, s2.buy.freeSpinsAwarded, WB, namesB, multList, meta);
check("bonus", "free spins played", b.rounds.length, s2.freeSpins.length);
s2.freeSpins.forEach((f, j) => {
  const ours = b.rounds[j];
  check(`free spin ${j + 1}`, "number of tumbles", ours.views.length, f.tumbles.length);
  f.tumbles.forEach((t, k) => {
    check(`free spin ${j + 1} tumble ${k}`, "grid", ours.views[k]?.map((reel) => reel.map(cell)), t.map((reel) => reel.map(cell)));
    fsViews += 1;
  });
  check(`free spin ${j + 1}`, "multiplier", ours.win.toFixed(2), f.calculatedMultiplier);
  fsTotal += ours.win;
});
// The two free spins whose answers the server sent: the same grids, the cluster wins and the bomb multiplier.
for (const a of s2.serverAnswers) {
  const ours = b.rounds[a.roundIndex];
  a.rounds.forEach((r, k) => check(`answer of free spin ${a.freeSpin} round ${k}`, "grid", ours.views[k].map((reel) => reel.map(cell)), r.view.map((reel) => reel.map(cell))));
  check(`answer of free spin ${a.freeSpin}`, "total multiplier", ours.win, Number(a.totalMultiplier));
  check(`answer of free spin ${a.freeSpin}`, "bomb multiplier", ours.bombs, a.rounds[0].paylines[0]?.bombMultiplier || 0);
}
const bonusPay = Number(s2.buy.stake) * (3 + fsTotal);
check("bonus", "payout", bonusPay.toFixed(2), s2.buy.recordPayout);
check("bonus", "multiplier of the price", (bonusPay / Number(s2.buy.price)).toFixed(2), s2.buy.recordMultiplier);
// The further spin, nonce 1, base game.
const f2 = s2.furtherSpin;
let cur2 = grid(s2.serverSeed, s2.clientSeed, f2.nonce, 0, 0, W).grid.map((reel) => reel.map((i) => names[i]));
let tot2 = 0;
f2.rounds.forEach((round, k) => {
  if (k > 0) cur2 = tumble(cur2, evaluate(cur2).removed, grid(s2.serverSeed, s2.clientSeed, f2.nonce, 0, k, W).grid.map((reel) => reel.map((i) => names[i])));
  check(`bet 17 round ${k}`, "view", cur2, round.view.map((reel) => reel.map((x) => x.symbol)));
  tot2 += evaluate(cur2).wins.reduce((a, w) => a + w.multiplier, 0);
});
check("bet 17", "total multiplier", tot2, Number(f2.totalMultiplier));
console.log(`session 2         bought bonus: 4 bonus symbols (3x), ${s2.freeSpins.length} free spins, ${fsViews} grids and tumbles, free spin multipliers ${b.rounds.map((r) => r.win.toFixed(2)).join(" ")}, payout ${bonusPay.toFixed(2)} for ${s2.buy.price}; further spin ${tot2}x; ${failures - failuresBefore} failures`);
process.exit(failures ? 1 : 0);
