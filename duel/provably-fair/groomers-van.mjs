// Duel Groomer's Van, a slot with 6 reels and 5 rows, cluster pays anywhere and tumbling reels.
// Specification: duel/docs/provably-fair-2026-11-24.md, "Calculation Code of the Verifier", section "Groomer's Van",
// for the grids. The weights come from /api/v2/slots, the pay table from the game's Symbols tab, the tumble from the
// answers of the server and the record's Verify tab: see duel/audits/groomers-van.
import { createHmac } from "node:crypto";

const MAX_UINT32 = 0xffffffff;
const M64 = 0xffffffffffffffffn;

// The whole spin starts from 32 bits: the first 4 bytes of HMAC-SHA256(key = serverSeed as bytes,
// message = "<clientSeed as hex of its UTF-8 bytes>:<nonce>").
export function outcomeIndex(serverSeed, clientSeed, nonce) {
  const message = `${Buffer.from(clientSeed, "utf8").toString("hex")}:${nonce}`;
  return createHmac("sha256", Buffer.from(serverSeed, "hex")).update(message, "utf8").digest().readUInt32BE(0);
}
export function tumbleSeed(outcome, roundIndex, tumbleIndex) {
  let x = outcome >>> 0;
  x ^= Math.imul(roundIndex + 1, 0x9e3779b9) >>> 0;
  x ^= Math.imul(tumbleIndex + 1, 0x85ebca6b) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0xc2b2ae35) >>> 0;
  x ^= x >>> 16;
  return x >>> 0;
}
export class Pcg32 {
  constructor(seed32) {
    this.increment = 0x5851f42d4c957f2dn;
    let s = BigInt(seed32 >>> 0);
    s = (s + 0x9e3779b97f4a7c15n) & M64;
    s = ((s ^ (s >> 30n)) * 0xbf58476d1ce4e5b9n) & M64;
    s = ((s ^ (s >> 27n)) * 0x94d049bb133111ebn) & M64;
    s ^= s >> 31n;
    this.state = s;
  }
  next() {
    const old = this.state;
    this.state = (old * 6364136223846793005n + this.increment) & M64;
    const xorShifted = Number(((old >> 18n) ^ old) >> 27n) >>> 0;
    const rot = Number(old >> 59n) & 31;
    return ((xorShifted >>> rot) | (xorShifted << ((32 - rot) & 31))) >>> 0;
  }
}
// One full grid for a round and a tumble. The paid spin is round 0. The free spins of a bonus are rounds 0, 1, 2 and so
// on of the same outcome, drawn with the bonus game weights (checked against a played bonus on 2026-11-27).: grid[reel][row] is a symbol index (0 to 8 symbol_1 to symbol_9, then the
// symbols after them in the config). reelWeights[reel] are that reel's weights. multiplierSymbol and multiplierValues
// (as [value, weight] pairs expanded to a list) only in the bonus game.
export function grid(serverSeed, clientSeed, nonce, roundIndex, tumbleIndex, reelWeights, { rows = 5, multiplierSymbol = null, multiplierValues = null } = {}) {
  const prng = new Pcg32(tumbleSeed(outcomeIndex(serverSeed, clientSeed, nonce), roundIndex, tumbleIndex));
  const g = reelWeights.map((weights) => {
    const total = weights.reduce((a, b) => a + b, 0);
    const maxFair = MAX_UINT32 - (MAX_UINT32 % total);
    return Array.from({ length: rows }, () => {
      let r;
      do r = prng.next(); while (r >= maxFair);
      let pick = r % total;
      let i = 0;
      while (pick >= weights[i]) pick -= weights[i++];
      return i;
    });
  });
  const multipliers = [];
  if (multiplierSymbol !== null && multiplierValues?.length) {
    const maxFair = MAX_UINT32 - (MAX_UINT32 % multiplierValues.length);
    g.forEach((reel, c) => reel.forEach((s, r) => {
      if (s !== multiplierSymbol) return;
      let x;
      do x = prng.next(); while (x >= maxFair);
      multipliers.push({ position: c * rows + r, value: multiplierValues[x % multiplierValues.length] });
    }));
  }
  return { grid: g, multipliers };
}

// The pay table of the base game from the Symbols tab: for symbol_1 to symbol_9, the multiplier for 8, 9, 10, 11 and
// 12 or more. The bonus game tab shows the same symbol pays.
export const PAYS = [
  [0.4, 0.4, 0.6, 0.7, 2],
  [0.5, 0.6, 0.7, 1, 2.5],
  [0.6, 0.7, 0.9, 1.2, 3],
  [0.7, 0.9, 1.2, 1.5, 4],
  [1, 1.2, 1.5, 2, 5],
  [1.5, 1.6, 2.2, 2.8, 7],
  [1.8, 2.2, 2.8, 3.5, 9],
  [2.5, 3.5, 4.5, 5.5, 14],
  [5, 6, 8, 10, 25],
];
export const pay = (symbol, count) => (count < 8 ? 0 : PAYS[symbol][Math.min(count, 12) - 8]);

// The symbol each weight stands for, per game mode, in the order of the config's symbols_by_condition.
export const symbolOrder = (config, mode) => config.weights.symbols_by_condition[mode].map((s) => s.code);
export const reelWeightsOf = (config, mode) => config.weights.symbol_distributions_by_condition[mode].slice().sort((a, b) => a.reelIndex - b.reelIndex).map((r) => r.symbolWeights);

// A tumble: the symbols of the winning clusters are removed, the others in each reel fall down, and the empty places
// at the top of each reel are filled from a new full grid for the next tumble index, taking its symbols at the same
// places.
export function tumble(view, removed, next) {
  return view.map((reel, c) => {
    const kept = reel.filter((_, r) => !removed.has(c * reel.length + r));
    const empty = reel.length - kept.length;
    return [...next[c].slice(0, empty), ...kept];
  });
}

// The wins of one view: a symbol pays when it and the wilds together appear 8 or more times anywhere. The bonus symbol
// pays 3x for 4, 5x for 5 and 100x for 6 or more. Returns the wins and the places that are removed for the tumble:
// every symbol of a winning cluster and the wilds.
export function evaluate(view) {
  const cells = view.flatMap((reel, c) => reel.map((s, r) => ({ s, p: c * reel.length + r })));
  const wilds = cells.filter((x) => x.s === "wild");
  const wins = [];
  const removed = new Set();
  for (let i = 0; i < 9; i++) {
    const own = cells.filter((x) => x.s === `symbol_${i + 1}`);
    const count = own.length + wilds.length;
    if (own.length && count >= 8) {
      wins.push({ symbol: `symbol_${i + 1}`, count, multiplier: pay(i, count) });
      own.forEach((x) => removed.add(x.p));
      wilds.forEach((x) => removed.add(x.p));
    }
  }
  const scatters = cells.filter((x) => x.s === "bonus").length;
  if (scatters >= 4) wins.push({ symbol: "bonus", count: scatters, multiplier: scatters >= 6 ? 100 : scatters === 5 ? 5 : 3 });
  return { wins, removed };
}

// One free spin of the bonus game, round j of the outcome. The grid is drawn with the bonus weights, multiplier symbols
// get a value from the config's multiplier weights, clusters tumble as in the base game, and multiplier symbols stay on
// the grid. When the free spin has a cluster win, the sum of its cluster wins is multiplied by the sum of the multiplier
// symbols on the final grid (the "bomb multiplier"); without a cluster win the multipliers pay nothing. Returns the
// views of every tumble, the cluster win, the bomb sum, the win of the free spin and the bonus symbols on the final grid.
// Bonus symbols do not pay inside a free spin unless scatterPays is set (not observed in play, see the audit).
export function freeSpin(outcome, j, reelWeights, names, multiplierList, { scatterPays = false } = {}) {
  const totals = reelWeights.map((w) => w.reduce((a, b) => a + b, 0));
  const maxFair = totals.map((t) => MAX_UINT32 - (MAX_UINT32 % t));
  const maxFairM = MAX_UINT32 - (MAX_UINT32 % multiplierList.length);
  const draw = (k) => {
    const prng = new Pcg32(tumbleSeed(outcome, j, k));
    const g = reelWeights.map((weights, c) => Array.from({ length: 5 }, () => {
      let r;
      do r = prng.next(); while (r >= maxFair[c]);
      let pick = r % totals[c];
      let i = 0;
      while (pick >= weights[i]) pick -= weights[i++];
      return { s: names[i], m: null };
    }));
    g.forEach((reel) => reel.forEach((x) => {
      if (x.s !== "multiplier") return;
      let v;
      do v = prng.next(); while (v >= maxFairM);
      x.m = multiplierList[v % multiplierList.length];
    }));
    return g;
  };
  let cur = draw(0);
  const views = [cur];
  let clusterWin = 0, scatterWin = 0;
  for (let k = 1; k < 200; k++) {
    const e = evaluate(cur.map((reel) => reel.map((x) => x.s)));
    clusterWin += e.wins.filter((w) => w.symbol !== "bonus").reduce((a, w) => a + w.multiplier, 0);
    if (!e.wins.some((w) => w.symbol !== "bonus")) {
      if (scatterPays) scatterWin = e.wins.filter((w) => w.symbol === "bonus").reduce((a, w) => a + w.multiplier, 0);
      break;
    }
    const next = draw(k);
    cur = cur.map((reel, c) => {
      const kept = reel.filter((_, r) => !e.removed.has(c * 5 + r));
      return [...next[c].slice(0, 5 - kept.length), ...kept];
    });
    views.push(cur);
  }
  const final = cur.flat();
  const bombs = final.filter((x) => x.s === "multiplier").reduce((a, x) => a + x.m, 0);
  const win = (clusterWin > 0 && bombs > 0 ? clusterWin * bombs : clusterWin) + scatterWin;
  return { views, clusterWin, bombs, win, scatterWin, bonusSymbols: final.filter((x) => x.s === "bonus").length };
}

// A whole bonus of `spins` free spins of one outcome, with retriggers as the config states them: a free spin that ends
// with 3, 4, 5 or 6 bonus symbols adds 3, 5, 8 or 10 free spins, at most maxRetriggers times. Not capped.
export function bonusGame(outcome, spins, reelWeights, names, multiplierList, meta, options) {
  let total = 0, left = spins, j = 0, retriggers = 0;
  const rounds = [];
  while (left > 0) {
    const f = freeSpin(outcome, j, reelWeights, names, multiplierList, options);
    rounds.push(f);
    total += f.win;
    if (f.bonusSymbols >= 3 && retriggers < meta.max_retriggers) { left += meta.retrigger_rewards[Math.min(f.bonusSymbols, 6)]; retriggers += 1; }
    left -= 1;
    j += 1;
  }
  return { total, rounds, retriggers };
}
