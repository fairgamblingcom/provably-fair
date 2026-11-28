// Simulates the Groomer's Van base game and the bought bonus with fixed seeds, writes simulation.json and the simulated RTP in 04-rtp-payouts/enumeration.json. Run: node duel/audits/groomers-van/05-simulation/simulate.mjs [base spins] [bought bonuses]
// Without an argument it writes its result files and the charts; with an argument it only prints the result.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Pcg32, bonusGame, evaluate, reelWeightsOf, symbolOrder, tumble, tumbleSeed } from "../../../provably-fair/groomers-van.mjs";
import { writeSimulationChart } from "../../../../simulation-chart.mjs";

// A run without an argument writes its files and draws the charts. A run with an argument only prints its result,
// so a short test run never replaces the full result on file.
const keep = process.argv.length <= 2;
const save = (file, text) => { if (keep) writeFileSync(file, text); };
process.on("exit", (code) => {
  if (keep) writeSimulationChart(new URL("simulation.json", import.meta.url));
  // The rounds are random, so the test fails in a small share of runs even when everything is right.
  if (code) console.log("A single failed run can be chance. A real fault fails on every run: run it again.");
});

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const count = Number(process.argv[2] ?? 1_000_000);
const buys = Number(process.argv[3] ?? 1_000_000);

const config = read("04-rtp-payouts/slot-config.json").config;
const W = reelWeightsOf(config, "base_game");
const names = symbolOrder(config, "base_game");
const WB = reelWeightsOf(config, "bonus_game");
const namesB = symbolOrder(config, "bonus_game");
const meta = config.features[0].metadata;
const multList = Object.entries(meta.multiplier_values).flatMap(([v, w]) => Array(w).fill(Number(v)));

// Outcome indices come from SHA-256 of a counter, so every run gives the same numbers.
const seeded = (label, i) => createHash("sha256").update(`${label}:${i}`).digest().readUInt32BE(0);
const started = Date.now();
// Base game: wins of clusters and bonus symbols over all tumbles, how often 3 to 6 bonus symbols end a spin, and the
// number of bonus symbols in the first grid (for the chi-squared test).
const gridFrom = (outcome, k) => {
  const prng = new Pcg32(tumbleSeed(outcome, 0, k));
  return W.map((weights) => {
    const sum = weights.reduce((a, c) => a + c, 0);
    const maxFair = 0xffffffff - (0xffffffff % sum);
    return Array.from({ length: 5 }, () => {
      let r;
      do r = prng.next(); while (r >= maxFair);
      let pick = r % sum, i = 0;
      while (pick >= weights[i]) pick -= weights[i++];
      return names[i];
    });
  });
};
let baseWin = 0, baseWin2 = 0;
const triggers = { 3: 0, 4: 0, 5: 0, 6: 0 };
const firstGridBonus = new Float64Array(7);
const baseWins = new Float64Array(count);
const baseTrig = new Uint8Array(count);
for (let n = 0; n < count; n++) {
  const outcome = seeded("groomers-van-base-simulation", n);
  let cur = gridFrom(outcome, 0);
  firstGridBonus[Math.min(cur.flat().filter((x) => x === "bonus").length, 6)] += 1;
  let win = 0;
  for (let k = 1; k < 200; k++) {
    const e = evaluate(cur);
    win += e.wins.reduce((a, w) => a + w.multiplier, 0);
    if (!e.wins.some((w) => w.symbol !== "bonus")) break;
    cur = tumble(cur, e.removed, gridFrom(outcome, k));
  }
  const sc = cur.flat().filter((x) => x === "bonus").length;
  if (sc >= 3) { triggers[Math.min(sc, 6)] += 1; baseTrig[n] = Math.min(sc, 6); }
  baseWins[n] = win;
  baseWin += win;
  baseWin2 += win * win;
}
// Bought bonus: 3x for the 4 bonus symbols plus 10 free spins, capped at the maximum win of 5,000x.
const cap = Number(config.max_multiplier);
let paid = 0, paid2 = 0, spinsPlayed = 0, spinWin = 0, spinWin2 = 0, capped = 0;
const endBonus = new Float64Array(7);
const checkpoints = new Set();
for (let i = 0; i < 40; i++) checkpoints.add(Math.round(1000 * Math.pow(buys / 1000, i / 39)));
const convergence = [];
for (let n = 0; n < buys; n++) {
  const g = bonusGame(seeded("groomers-van-bonus-simulation", n), meta.scatter_rewards[meta.buy_scatter_count], WB, namesB, multList, meta);
  for (const r of g.rounds) { spinsPlayed += 1; spinWin += r.win; spinWin2 += r.win * r.win; endBonus[Math.min(r.bonusSymbols, 6)] += 1; }
  let x = 3 + g.total;
  if (x > cap) { x = cap; capped += 1; }
  paid += x;
  paid2 += x * x;
  if (checkpoints.has(n + 1)) convergence.push({ rounds: n + 1, rtp: paid / (n + 1) / config.features[0].buy_multiplier });
}
const price = config.features[0].buy_multiplier;
const buyMean = paid / buys, buySd = Math.sqrt(paid2 / buys - buyMean ** 2);
const buyRtp = buyMean / price, buyCi = (1.96 * buySd) / Math.sqrt(buys) / price;
// A natural bonus: mu, the mean win of one free spin, times the expected number of free spins, computed exactly from
// the chances that a free spin ends with 3, 4, 5 or 6 bonus symbols (at most 3 retriggers).
const mu = spinWin / spinsPlayed, muSe = Math.sqrt(spinWin2 / spinsPlayed - mu ** 2) / Math.sqrt(spinsPlayed);
const q = [3, 4, 5, 6].map((s) => endBonus[s] / spinsPlayed);
const memo = new Map();
const expectedSpins = (left, used) => {
  if (left <= 0) return 0;
  const key = `${left}:${used}`;
  if (memo.has(key)) return memo.get(key);
  let e = 1;
  const none = 1 - (used < meta.max_retriggers ? q.reduce((a, c) => a + c, 0) : 0);
  e += none * expectedSpins(left - 1, used);
  if (used < meta.max_retriggers) [3, 4, 5, 6].forEach((s, i) => { e += q[i] * expectedSpins(left - 1 + meta.retrigger_rewards[s], used + 1); });
  memo.set(key, e);
  return e;
};
const bonusValue = Object.fromEntries([3, 4, 5, 6].map((s) => [s, mu * expectedSpins(meta.scatter_rewards[s], 0)]));
let vSum = 0, vSum2 = 0;
for (let n = 0; n < count; n++) { const v = baseWins[n] + (baseTrig[n] ? bonusValue[baseTrig[n]] : 0); vSum += v; vSum2 += v * v; }
const baseOnly = baseWin / count;
const baseRtp = vSum / count;
const baseCi = 1.96 * Math.sqrt(vSum2 / count - baseRtp ** 2) / Math.sqrt(count);
const triggerShare = [3, 4, 5, 6].reduce((a, s) => a + (triggers[s] / count) * expectedSpins(meta.scatter_rewards[s], 0), 0);
const baseCiTotal = Math.sqrt(baseCi ** 2 + (1.96 * muSe * triggerShare) ** 2);
// Bonus symbols in the first grid of a paid spin: each place of reel c holds one with chance w_bonus / total, so the
// count follows exactly from the weights.
const bi = names.indexOf("bonus");
let dist = [1];
W.forEach((w) => { const p = w[bi] / w.reduce((a, c) => a + c, 0); for (let r = 0; r < 5; r++) { const nd = Array(dist.length + 1).fill(0); dist.forEach((v, k) => { nd[k] += v * (1 - p); nd[k + 1] += v * p; }); dist = nd; } });
const expectedFirst = Array.from({ length: 7 }, (_, k) => count * (k < 6 ? dist[k] : dist.slice(6).reduce((a, c) => a + c, 0)));
let chi2 = 0, df = -1;
firstGridBonus.forEach((c, k) => { if (expectedFirst[k] >= 5) { chi2 += (c - expectedFirst[k]) ** 2 / expectedFirst[k]; df += 1; } });
const z = (chi2 - df) / Math.sqrt(2 * df);
const pass = Math.abs(z) < 3;
// Bonus symbols do not pay inside a free spin in this model; if 4, 5 or 6 paid 3x, 5x or 100x there, a free spin would
// return this much more on average:
const scatterUpside = (endBonus[4] * 3 + endBonus[5] * 5 + endBonus[6] * 100) / spinsPlayed;
save(`${audit}05-simulation/simulation.json`, JSON.stringify({
  spins: count,
  boughtBonuses: buys,
  seconds: (Date.now() - started) / 1000,
  input: "Outcome indices from SHA-256 of a counter (labels groomers-van-base-simulation and groomers-van-bonus-simulation), so every run gives the same numbers. Base game weights for paid spins, bonus weights and multiplier values for free spins, the rules confirmed by the bought bonus of session 2",
  chiSquared: { test: "bonus symbols in the first grid of a paid spin, 0 to 6 or more, against the exact chances from the weights", statistic: chi2, df, z, pass },
  baseGame: { returnWithoutBonus: baseOnly, returnWithNaturalBonus: baseRtp, ci95: baseCiTotal, triggersPerSpin: Object.fromEntries(Object.entries(triggers).map(([k, v]) => [k, v / count])) },
  boughtBonus: { price, rtp: buyRtp, ci95: buyCi, meanPayoutInStakes: buyMean, sdInStakes: buySd, cappedAt5000: capped / buys },
  freeSpin: { mean: mu, se: muSe, endsWith3To6BonusSymbols: q, expectedSpins: Object.fromEntries([3, 4, 5, 6].map((s) => [s, expectedSpins(meta.scatter_rewards[s], 0)])), scatterPayUpsidePerFreeSpin: scatterUpside },
  convergence: { setting: "Bought bonus at 125 times the stake, return per price", exactRtp: null, exactRtpNote: "No exact figure: the bonus is too large to enumerate. The simulated return with its 95 % interval is in boughtBonus", sigma: buySd / price, sigmaSource: "simulation", points: convergence },
  counts: { outcomes: ["0", "1", "2", "3", "4", "5", "6 or more"].map((x) => `${x} bonus symbols in the first grid`), observed: [...firstGridBonus], expected: expectedFirst },
}, null, 2) + "\n");
// The slot is too large to enumerate, so its RTP figures are the simulated ones above.
save(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({
  note: "Simulated, not exact. The figures come from 05-simulation/simulation.json and are rerun by 05-simulation/simulate.mjs with fixed seeds",
  exactRtp: null,
  simulatedRtp: {
    baseGameWithNaturalBonus: { rtp: baseRtp, ci95: baseCiTotal, min: baseRtp - baseCiTotal, max: baseRtp + baseCiTotal },
    boughtBonus: { rtp: buyRtp, ci95: buyCi, min: buyRtp - buyCi, max: buyRtp + buyCi },
  },
  stated: { blended: Number(config.rtp_per_condition.blended) / 100, base_game: Number(config.rtp_per_condition.base_game) / 100, bonus_game: Number(config.rtp_per_condition.bonus_game) / 100 },
}, null, 2) + "\n");
console.log(`simulation        ${count.toLocaleString("en-US")} paid spins: ${(baseOnly * 100).toFixed(2)} % without the bonus, ${(baseRtp * 100).toFixed(2)} % ± ${(baseCiTotal * 100).toFixed(2)} with it; ${buys.toLocaleString("en-US")} bought bonuses: ${(buyRtp * 100).toFixed(2)} % ± ${(buyCi * 100).toFixed(2)} of the price; first-grid bonus symbols chi-squared ${chi2.toFixed(1)} on ${df} (z ${z.toFixed(2)}) ${pass ? "PASS" : "FAIL"}`);
process.exit(pass ? 0 : 1);
