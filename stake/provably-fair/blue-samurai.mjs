// Stake Blue Samurai.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Blue Samurai".
// Reference cases: stake/audits/blue-samurai/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

// The board: five reels, the first and the fifth with three rows, the three in the middle with four. A spin has one
// float per position, 18 in all, in the order of the reels from left to right and from top to bottom in a reel.
export const ROWS = [3, 4, 4, 4, 3];
export const POSITIONS = 18;
// A special spin only spins the three reels in the middle: twelve floats.
export const SPECIAL_POSITIONS = 12;

// The 40 lines, always all played: for each reel from left to right the row the line crosses, 0 is the top row.
// LINES[0] is line 1. Read from the game, Game Info, tab Paylines.
export const LINES = [
  [0, 0, 0, 0, 0],
  [0, 1, 1, 1, 0],
  [1, 1, 1, 1, 1],
  [1, 2, 2, 2, 1],
  [2, 2, 2, 2, 2],
  [2, 3, 3, 3, 2],
  [0, 0, 1, 0, 0],
  [0, 1, 0, 1, 0],
  [1, 1, 2, 1, 1],
  [1, 2, 1, 2, 1],
  [2, 2, 3, 2, 2],
  [2, 3, 2, 3, 2],
  [0, 0, 0, 1, 0],
  [0, 1, 1, 0, 0],
  [1, 1, 1, 2, 1],
  [1, 2, 2, 1, 1],
  [2, 2, 2, 3, 2],
  [2, 3, 3, 2, 2],
  [0, 0, 1, 1, 0],
  [0, 1, 0, 0, 0],
  [1, 1, 2, 2, 1],
  [1, 2, 1, 1, 1],
  [2, 2, 3, 3, 2],
  [2, 3, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [1, 2, 3, 2, 1],
  [1, 1, 0, 1, 1],
  [2, 2, 1, 2, 2],
  [0, 1, 2, 2, 1],
  [1, 2, 3, 3, 2],
  [1, 1, 0, 0, 0],
  [2, 2, 1, 1, 1],
  [0, 2, 1, 2, 1],
  [1, 3, 2, 3, 2],
  [1, 0, 1, 0, 0],
  [2, 1, 2, 1, 1],
  [2, 1, 0, 1, 2],
  [0, 2, 3, 2, 0],
  [1, 0, 0, 0, 1],
  [1, 3, 3, 3, 1],
];

// What equal symbols from the left reel on pay on a line, as multiples of the whole bet. Read from the game, Game
// Info, tab Pay Table. A regular spin pays for four and five of the nine plain symbols, a bonus spin also for three,
// and more.
export const PAYS = {
  regular: {
    s1: { 4: 1.5, 5: 3 },
    s2: { 4: 1.5, 5: 3 },
    s3: { 4: 1.5, 5: 4 },
    s4: { 4: 1.5, 5: 4 },
    s5: { 4: 2, 5: 4 },
    s6: { 4: 2, 5: 4 },
    s7: { 4: 2, 5: 4 },
    s8: { 4: 1.5, 5: 3 },
    s9: { 4: 1.5, 5: 3 },
    wild: { 4: 2.5, 5: 12.5 },
    samurai: { 3: 0.5, 4: 1, 5: 1.5 },
  },
  bonus: {
    s1: { 3: 1, 4: 2, 5: 8 },
    s2: { 3: 1, 4: 2, 5: 8 },
    s3: { 3: 1.5, 4: 3, 5: 10 },
    s4: { 3: 1.5, 4: 3, 5: 10 },
    s5: { 3: 2, 4: 4, 5: 12 },
    s6: { 3: 2, 4: 4, 5: 12 },
    s7: { 3: 2, 4: 4, 5: 12 },
    s8: { 3: 1.5, 4: 3, 5: 10 },
    s9: { 3: 1.5, 4: 3, 5: 10 },
    wild: { 3: 5, 4: 10, 5: 20 },
    samurai: { 3: 0.5, 4: 2, 5: 4 },
  },
};
// What the special game pays for the number of samurais on the twelve positions of the three middle reels after its
// five spins, as multiples of the whole bet.
export const SPECIAL_PAYS = [0, 1, 1.5, 2, 2.5, 5, 8, 12, 16, 30, 100, 250, 500];
export const SCATTERS_FOR_BONUS = 3;
export const BONUS_SPINS = 10;
export const BONUS_SPIN_CAP = 180;
export const SPECIAL_SPINS = 5;

// What five symbols on a line pay, as a multiple of the whole bet, or null. Symbols count from the left reel. A wild
// stands for every symbol except the scatter. If wilds alone and the symbol with wilds would both pay, only the
// higher prize is paid.
export function linePay(symbols, table) {
  let wilds = 0;
  while (wilds < 5 && symbols[wilds] === "wild") wilds += 1;
  let best = table.wild[wilds] ? { symbol: "wild", hits: wilds, multiplier: table.wild[wilds] } : null;
  const first = symbols[wilds];
  if (first && first !== "scatter") {
    let hits = wilds;
    while (hits < 5 && (symbols[hits] === first || symbols[hits] === "wild")) hits += 1;
    const multiplier = table[first][hits] ?? 0;
    if (multiplier > 0 && multiplier >= (best?.multiplier ?? 0)) best = { symbol: first, hits, multiplier };
  }
  return best;
}

// The winning lines of a regular or a bonus spin for the symbols on the board: view[reel][row].
export function lineWins(view, type) {
  const wins = [];
  LINES.forEach((line, k) => {
    const win = linePay(line.map((row, reel) => view[reel][row]), PAYS[type]);
    if (win) wins.push({ line: k + 1, ...win });
  });
  return wins;
}

// The chance of every symbol on one position. Stake's documentation says that each symbol has a fixed chance and
// that the two outer reels differ from the three in the middle, and gives no numbers. The numbers are read from the
// symbol lookup on Stake's calculation page, which names the symbol for any float and either kind of reel:
// stake/audits/blue-samurai/03-game-logic/04c-lookup-outer-01-below.png and following. The scatter is only on the
// middle reels.
export const WEIGHTS = {
  outer: [["s1", 0.075], ["s2", 0.075], ["s3", 0.08], ["s4", 0.08], ["s5", 0.08], ["s6", 0.08], ["s7", 0.08], ["s8", 0.08], ["s9", 0.15], ["samurai", 0.17], ["wild", 0.05]],
  inner: [["s1", 0.09], ["s2", 0.09], ["s3", 0.07], ["s4", 0.06], ["s5", 0.09], ["s6", 0.08], ["s7", 0.08], ["s8", 0.065], ["s9", 0.15], ["samurai", 0.12], ["scatter", 0.04], ["wild", 0.065]],
};

// The symbol for a float: the chances are added up in the order above, and the symbol is the first whose running
// total is larger than the float. The totals are added as floating point numbers, as Stake's lookup does: it gives
// s6 for exactly 0.47 on an outer reel, because 0.075 + 0.075 + 0.08 × 4 is 0.47000000000000003 in floating point.
// No float made of four bytes lies between 0.47 and that total, so this does not change any result.
export function symbolOf(float, kind) {
  let total = 0;
  for (const [symbol, chance] of WEIGHTS[kind]) {
    total += chance;
    if (float < total) return symbol;
  }
  return WEIGHTS[kind].at(-1)[0];
}

const KINDS = ROWS.flatMap((rows, reel) => Array(rows).fill(reel === 0 || reel === 4 ? "outer" : "inner"));

// The floats of one round. A regular or a bonus round uses 18 floats, a special round 12. The rounds of a bet use the
// floats one after the other, so a round starts where the round before it ended.
export function roundFloats(serverSeed, clientSeed, nonce, floatsBefore, special = false) {
  return floats(serverSeed, clientSeed, nonce, special ? SPECIAL_POSITIONS : POSITIONS, floatsBefore * 4);
}

// The board of a regular or a bonus round for its 18 floats: view[reel][row].
export function boardOf(floatList) {
  const symbols = floatList.map((f, i) => symbolOf(f, KINDS[i]));
  let next = 0;
  return ROWS.map((rows) => symbols.slice(next, (next += rows)));
}

// One special round: the twelve positions of the three middle reels, with the samurais of the special rounds before
// it staying in place. A position that already holds a samurai does not use its float.
export function specialBoard(floatList, before) {
  const held = before ? before.flat() : [];
  const symbols = floatList.map((f, i) => (held[i] === "samurai" ? "samurai" : symbolOf(f, "inner")));
  return [symbols.slice(0, 4), symbols.slice(4, 8), symbols.slice(8, 12)];
}

export const hitsBonus = (view) => view.flat().filter((s) => s === "scatter").length >= SCATTERS_FOR_BONUS;
export const hitsSpecial = (view) => [view[0], view[4]].some((reel) => reel.every((s) => s === "samurai"));

// A whole bet. It starts with a regular round. Three or more scatters give ten bonus rounds, also in a bonus round,
// until 180 bonus rounds have been given. A round whose first or fifth reel shows three samurais starts the special
// game: five special rounds that pay once, for the number of samurais on the board at the end.
//
// Not seen in the session and assumed here: a bonus round can start the special game like a regular round can
// (`specialInBonus: false` leaves that out), and the special game is played right after the round that won it,
// before any bonus rounds that are still open.
export function result(serverSeed, clientSeed, nonce, { specialInBonus = true } = {}) {
  const rounds = [];
  let used = 0;
  let bonusLeft = 0;
  let given = 0;
  let total = 0;
  const special = () => {
    let board = null;
    let samurais = 0;
    for (let i = 0; i < SPECIAL_SPINS; i++) {
      board = specialBoard(roundFloats(serverSeed, clientSeed, nonce, used, true), board);
      used += SPECIAL_POSITIONS;
      samurais = board.flat().filter((s) => s === "samurai").length;
      rounds.push({ type: "special", view: board, samurais, spinMultiplier: SPECIAL_PAYS[samurais] });
    }
    total += SPECIAL_PAYS[samurais];
  };
  const play = (type) => {
    const view = boardOf(roundFloats(serverSeed, clientSeed, nonce, used));
    used += POSITIONS;
    const paylines = lineWins(view, type);
    const spinMultiplier = paylines.reduce((sum, p) => sum + p.multiplier, 0);
    total += spinMultiplier;
    rounds.push({ type, view, paylines, spinMultiplier });
    if (hitsBonus(view) && given < BONUS_SPIN_CAP) {
      bonusLeft += BONUS_SPINS;
      given += BONUS_SPINS;
    }
    if (hitsSpecial(view) && (type === "regular" || specialInBonus)) special();
  };
  play("regular");
  while (bonusLeft > 0) {
    bonusLeft -= 1;
    play("bonus");
  }
  return { rounds, multiplier: total };
}

// Everything below is for the exact RTP and for fast simulation.

const INPUTS = 2 ** 32;
// How many of the 2^32 floats give each symbol: the floats below the running total, minus those of the symbols before.
export function inputsPerSymbol(kind) {
  let total = 0;
  let before = 0;
  return WEIGHTS[kind].map(([symbol, chance], i) => {
    total += chance;
    const below = i === WEIGHTS[kind].length - 1 ? INPUTS : Math.ceil(total * INPUTS);
    const count = below - before;
    before = below;
    return [symbol, count];
  });
}
const chances = (kind) => Object.fromEntries(inputsPerSymbol(kind).map(([symbol, count]) => [symbol, count / INPUTS]));

const binomial = (n, p) => {
  const out = [];
  let ways = 1;
  for (let k = 0; k <= n; k++) {
    out.push(ways * p ** k * (1 - p) ** (n - k));
    ways = (ways * (n - k)) / (k + 1);
  }
  return out;
};

// How many bonus rounds a bonus has on average when every bonus round wins ten more with chance p, until 180 have
// been given. Without the cap this would be 10 / (1 − 10p).
export function bonusRoundsPerBonus(p) {
  const memo = new Map();
  const expected = (left, given) => {
    if (left === 0) return 0;
    const key = left * 1000 + given;
    if (memo.has(key)) return memo.get(key);
    const more = given < BONUS_SPIN_CAP ? expected(left - 1 + BONUS_SPINS, given + BONUS_SPINS) : expected(left - 1, given);
    const value = 1 + p * more + (1 - p) * expected(left - 1, given);
    memo.set(key, value);
    return value;
  };
  return expected(BONUS_SPINS, BONUS_SPINS);
}

// The exact RTP. The positions of a round are independent, so the expected payout of a line is a sum over all lines
// of five symbols with the chances of their reels, and all 40 lines have the same expectation. With R and B the
// expected line payout of a regular and of a bonus round, s the chance that the first or the fifth reel shows three
// samurais, V the expected payout of a special game, b the chance of three or more scatters and N the bonus rounds
// per bonus, a bet returns R + sV + bN(B + sV) if a bonus round can start the special game, and R + sV + bNB if not.
export function enumerate() {
  const outer = chances("outer");
  const inner = chances("inner");
  const reels = [outer, inner, inner, inner, outer];
  const lineValue = (table) => {
    let value = 0;
    const walk = (reel, line, chance) => {
      if (reel === 5) {
        value += chance * (linePay(line, table)?.multiplier ?? 0);
        return;
      }
      for (const [symbol, p] of Object.entries(reels[reel])) {
        line.push(symbol);
        walk(reel + 1, line, chance * p);
        line.pop();
      }
    };
    walk(0, [], 1);
    return value * LINES.length;
  };
  const regular = lineValue(PAYS.regular);
  const bonus = lineValue(PAYS.bonus);
  const scatters = binomial(12, inner.scatter);
  const chanceOfBonus = 1 - scatters[0] - scatters[1] - scatters[2];
  const chanceOfSpecial = 1 - (1 - outer.samurai ** 3) ** 2;
  // After five special rounds a position holds a samurai unless all five of its floats missed.
  const samuraiAtEnd = 1 - (1 - inner.samurai) ** SPECIAL_SPINS;
  const samurais = binomial(SPECIAL_POSITIONS, samuraiAtEnd);
  const special = samurais.reduce((sum, p, k) => sum + p * SPECIAL_PAYS[k], 0);
  const perBonus = bonusRoundsPerBonus(chanceOfBonus);
  const rtp = regular + chanceOfSpecial * special + chanceOfBonus * perBonus * (bonus + chanceOfSpecial * special);
  const rtpWithoutSpecialInBonus = regular + chanceOfSpecial * special + chanceOfBonus * perBonus * bonus;
  return {
    rtp,
    rtpWithoutSpecialInBonus,
    rtpRegularLines: regular,
    rtpSpecialAfterRegular: chanceOfSpecial * special,
    rtpBonusLines: chanceOfBonus * perBonus * bonus,
    rtpSpecialAfterBonus: chanceOfBonus * perBonus * chanceOfSpecial * special,
    expectedPayoutOfABonusRound: bonus,
    expectedPayoutOfASpecialGame: special,
    chanceOfBonus,
    chanceOfSpecial,
    bonusRoundsPerBonus: perBonus,
    chanceBySamuraisInSpecial: samurais,
    chances: { outer, inner },
    maxMultiplier: { regularLine: PAYS.regular.wild[5], bonusLine: PAYS.bonus.wild[5], specialGame: SPECIAL_PAYS[12] },
  };
}

// The line payout of a round and what it starts, from its 18 floats, without the details. For the simulation.
const ALL = WEIGHTS.inner.map(([s]) => s);
const tables = {};
const tableOf = (type) => {
  if (tables[type]) return tables[type];
  const n = ALL.length;
  const table = new Float64Array(n ** 5);
  for (let i = 0; i < table.length; i++) {
    const line = [Math.floor(i / n ** 4) % n, Math.floor(i / n ** 3) % n, Math.floor(i / n ** 2) % n, Math.floor(i / n) % n, i % n].map((s) => ALL[s]);
    table[i] = line[0] === "scatter" || line[4] === "scatter" ? 0 : (linePay(line, PAYS[type])?.multiplier ?? 0);
  }
  return (tables[type] = table);
};
const START = ROWS.map((_, reel) => ROWS.slice(0, reel).reduce((a, b) => a + b, 0));
const SAMURAI = ALL.indexOf("samurai");
const SCATTER = ALL.indexOf("scatter");
export function quickRound(floatList, type) {
  const table = tableOf(type);
  const n = ALL.length;
  const codes = floatList.map((f, i) => ALL.indexOf(symbolOf(f, KINDS[i])));
  let multiplier = 0;
  for (const l of LINES) multiplier += table[(((codes[START[0] + l[0]] * n + codes[START[1] + l[1]]) * n + codes[START[2] + l[2]]) * n + codes[START[3] + l[3]]) * n + codes[START[4] + l[4]]];
  let scatters = 0;
  for (let i = 3; i < 15; i++) if (codes[i] === SCATTER) scatters += 1;
  const special = (codes[0] === SAMURAI && codes[1] === SAMURAI && codes[2] === SAMURAI) || (codes[15] === SAMURAI && codes[16] === SAMURAI && codes[17] === SAMURAI);
  return { multiplier, bonus: scatters >= SCATTERS_FOR_BONUS, special, codes };
}
export const SYMBOLS = ALL;
