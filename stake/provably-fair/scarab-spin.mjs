// Stake Scarab Spin.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Scarab Spin / Tome of Life".
// Reference cases: stake/audits/scarab-spin/02-rng/reference-cases.json.
import { floats, inputsPerIndex } from "./core.mjs";

// The five reels, top to bottom, with the names Stake's calculation page uses for the symbols. The first four reels
// have 30 positions, the fifth has 41. Stake's documentation gives only the lengths. The symbols are read from the
// calculation page: stake/audits/scarab-spin/02-rng/02b-reel-strips-1.png to 02b-reel-strips-3.png.
export const REELS = [
  "five queen ten three jack ace four ten queen two nine ten scatter queen jack wild queen ace two king one queen five king four ten one nine three ten".split(" "),
  "queen jack three queen ace wild queen jack five nine queen three king one jack two ten one nine scatter ace four ten king two jack queen five jack four".split(" "),
  "king nine five ten three king jack wild queen ten three nine jack one ace ten four ace king one nine ten two queen nine four king five nine scatter".split(" "),
  "king nine five ace two jack one ten four jack three queen five jack ten four ace queen scatter ten king three jack four nine ace two nine ace wild".split(" "),
  "three ten jack two king ten wild king nine one ten five ace jack scatter nine ace four queen ace four ten five queen three nine wild jack two queen king five jack ten three queen four nine one ace nine".split(" "),
];
// What the game calls the symbols.
export const NAMES = { nine: "Cat", ten: "Gold Coin", jack: "Diamond", queen: "Spade", king: "Club", ace: "Heart", five: "Blue Coin", four: "Green Gem", three: "Purple Gem", two: "Red Gem", one: "Yellow Gem", wild: "King Tut", scatter: "Scarab" };

// The 20 lines: for each reel from left to right the row the line crosses, 0 top, 1 middle, 2 bottom. LINES[0] is
// line 1. Read from the game, Game Info, tab Paylines: stake/audits/scarab-spin/03-game-logic/01h-game-info-paylines.png.
// The game also draws a line when the mouse points at its number: 03a-line-01.png to 03a-line-20.png.
// A bet on n lines plays lines 1 to n.
export const LINES = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 0, 1, 2, 1],
  [1, 2, 1, 0, 1],
  [0, 1, 1, 1, 2],
  [2, 1, 1, 1, 0],
  [1, 0, 0, 1, 2],
  [1, 2, 2, 1, 0],
  [1, 1, 0, 1, 2],
  [1, 1, 2, 1, 0],
  [0, 0, 1, 2, 1],
  [2, 2, 1, 0, 1],
  [1, 0, 1, 2, 2],
  [1, 2, 1, 0, 0],
  [0, 0, 0, 1, 2],
];

// What 2, 3, 4 and 5 equal symbols from the left pay on a line, in bets per line. The pay table of the game gives the
// payouts as multiples of the whole bet on 20 lines, so these are its numbers times 20:
// stake/audits/scarab-spin/03-game-logic/01f-game-info-pay-table.png and 01g-game-info-pay-table-continued.png.
// stake/audits/scarab-spin/04-rtp-payouts/payouts.json names the wins of the session for every entry.
export const PAYS = {
  nine: [0, 0, 2, 5, 25, 100],
  ten: [0, 0, 0, 5, 25, 100],
  jack: [0, 0, 0, 5, 25, 100],
  queen: [0, 0, 0, 5, 25, 100],
  king: [0, 0, 0, 5, 50, 100],
  ace: [0, 0, 0, 10, 50, 125],
  five: [0, 0, 0, 10, 50, 250],
  four: [0, 0, 0, 10, 75, 250],
  three: [0, 0, 0, 15, 100, 400],
  two: [0, 0, 2, 25, 100, 750],
  one: [0, 0, 2, 25, 100, 750],
  wild: [0, 0, 10, 200, 2000, 10000],
};
// What 2, 3, 4 and 5 scarabs anywhere on the fifteen positions pay, in total bets.
export const SCATTER_PAYS = [0, 0, 2, 6, 50, 500];
// A combination in which a wild acts as another symbol pays double.
export const WILD_MULTIPLIER = 2;
// Three or more scarabs give 15 free spins, also during free spins, up to 180 free spins in one bonus. Everything a
// free spin wins is tripled, except a line of five wilds. These rules stand in the game under Game Info:
// stake/audits/scarab-spin/03-game-logic/01e-game-info-rules.png.
export const SCATTERS_FOR_BONUS = 3;
export const FREE_SPINS = 15;
export const FREE_SPIN_CAP = 180;
export const FREE_SPIN_MULTIPLIER = 3;
export const ROWS = 3;
export const FLOATS_PER_ROUND = 5;

// One float per reel: stop = floor(float × positions of the reel). The stop is the position shown in the middle
// row. A bet with free spins has more rounds: round 0 is the paid spin, and round r uses the five floats after the
// floats of the rounds before it, so it starts at byte 20 × r of the stream.
export function stops(serverSeed, clientSeed, nonce, round = 0) {
  return floats(serverSeed, clientSeed, nonce, FLOATS_PER_ROUND, round * FLOATS_PER_ROUND * 4).map((f, i) => Math.floor(f * REELS[i].length));
}

// The fifteen symbols for five stops: rows[0] is the top row. The top row shows the position before the stop, the
// bottom row the position after it, and the reel wraps around.
export function grid(stopList) {
  return Array.from({ length: ROWS }, (_, row) => stopList.map((stop, i) => REELS[i][(stop + row - 1 + REELS[i].length) % REELS[i].length]));
}

// What five symbols on a line pay, in bets per line, or null. Symbols count from the left reel. A wild stands for
// every symbol except the scarab, and a win that uses one in place of another symbol is doubled. Wilds alone pay as
// their own symbol and are not doubled. If a line could be read both ways, the higher payout counts. When both pay
// the same, Stake names the other symbol and not the wild (two wilds and three cats in a free spin of the session).
export function linePay(symbols) {
  let wilds = 0;
  while (wilds < 5 && symbols[wilds] === "wild") wilds += 1;
  let best = PAYS.wild[wilds] > 0 ? { symbol: "wild", hits: wilds, pays: PAYS.wild[wilds] } : null;
  const first = symbols[wilds];
  if (first && first !== "scatter") {
    let hits = wilds;
    let usedWild = wilds > 0;
    while (hits < 5 && (symbols[hits] === first || symbols[hits] === "wild")) {
      if (symbols[hits] === "wild") usedWild = true;
      hits += 1;
    }
    const pays = PAYS[first][hits] * (usedWild ? WILD_MULTIPLIER : 1);
    if (pays > 0 && pays >= (best?.pays ?? 0)) best = { symbol: first, hits, pays };
  }
  return best;
}

// One round. Multipliers are in total bets: a line pays its bets per line divided by the number of lines played.
// `tripleFiveWilds` leaves out the exception for five wilds, to show what it changes in the RTP.
export function spin(stopList, { lines = 20, free = false, tripleFiveWilds = false } = {}) {
  const rows = grid(stopList);
  const boost = free ? FREE_SPIN_MULTIPLIER : 1;
  const paylines = [];
  for (let k = 0; k < lines; k++) {
    const win = linePay(LINES[k].map((row, reel) => rows[row][reel]));
    const fiveWilds = win?.symbol === "wild" && win.hits === 5;
    if (win) paylines.push({ line: k + 1, symbol: win.symbol, hits: win.hits, multiplier: (win.pays * (fiveWilds && !tripleFiveWilds ? 1 : boost)) / lines });
  }
  const scatters = rows.flat().filter((s) => s === "scatter").length;
  const scatterMultiplier = SCATTER_PAYS[scatters] * boost;
  return { stops: stopList, rows, paylines, scatters, scatterMultiplier, roundMultiplier: paylines.reduce((sum, p) => sum + p.multiplier, 0) + scatterMultiplier, freeSpinsWon: scatters >= SCATTERS_FOR_BONUS ? FREE_SPINS : 0 };
}

// A whole bet: the paid spin and every free spin it leads to. Free spins that win free spins add them to the count,
// until 180 free spins have been given. A bought bonus (Tome of Life) has no paid spin: round 0 is the first of 15
// free spins. Its multipliers are in bets too, and its price is a fixed number of bets.
export function result(serverSeed, clientSeed, nonce, { lines = 20, bought = false } = {}) {
  const rounds = [];
  let remaining = bought ? FREE_SPINS : 0;
  let given = remaining;
  let total = 0;
  for (let round = 0; round === 0 || remaining > 0; round++) {
    const free = bought || round > 0;
    if (free) remaining -= 1;
    const played = spin(stops(serverSeed, clientSeed, nonce, round), { lines, free });
    if (played.freeSpinsWon && given < FREE_SPIN_CAP) {
      remaining += played.freeSpinsWon;
      given += played.freeSpinsWon;
    }
    total += played.roundMultiplier;
    rounds.push({ ...played, totalMultiplier: total, bonusRemaining: remaining });
  }
  return { rounds, multiplier: total };
}

// Everything below is for the exact RTP and for fast simulation.

const SYMBOLS = [...Object.keys(PAYS), "scatter"];
const SCATTER = SYMBOLS.indexOf("scatter");
// The payout of every possible line of five symbols, in bets per line.
let lineTable;
const tableOf = () => {
  if (lineTable) return lineTable;
  const n = SYMBOLS.length;
  lineTable = new Float64Array(n ** 5);
  for (let i = 0; i < lineTable.length; i++) {
    const line = [Math.floor(i / n ** 4) % n, Math.floor(i / n ** 3) % n, Math.floor(i / n ** 2) % n, Math.floor(i / n) % n, i % n].map((s) => SYMBOLS[s]);
    lineTable[i] = linePay(line)?.pays ?? 0;
  }
  return lineTable;
};
const CODES = REELS.map((reel) => Uint8Array.from(reel, (s) => SYMBOLS.indexOf(s)));
const WILD = SYMBOLS.indexOf("wild");
const FIVE_WILDS = [0, 1, 2, 3, 4].reduce((index) => index * SYMBOLS.length + WILD, 0);

// The multiplier of one round and its number of scarabs, without the details.
export function quickSpin(stopList, lines = 20, free = false) {
  const table = tableOf();
  const n = SYMBOLS.length;
  const at = (reel, row) => CODES[reel][(stopList[reel] + row - 1 + CODES[reel].length) % CODES[reel].length];
  const boost = free ? FREE_SPIN_MULTIPLIER : 1;
  let pays = 0;
  for (let k = 0; k < lines; k++) {
    const l = LINES[k];
    const index = (((at(0, l[0]) * n + at(1, l[1])) * n + at(2, l[2])) * n + at(3, l[3])) * n + at(4, l[4]);
    pays += index === FIVE_WILDS ? table[index] : table[index] * boost;
  }
  let scatters = 0;
  for (let reel = 0; reel < 5; reel++) for (let row = 0; row < ROWS; row++) if (at(reel, row) === SCATTER) scatters += 1;
  return { multiplier: pays / lines + SCATTER_PAYS[scatters] * boost, scatters };
}

const INPUTS = 2n ** 32n;
const toNumber = (numerator, denominator) => Number((numerator * 10n ** 30n) / denominator) / 1e30;

// How many free spins a bonus has on average when every free spin wins 15 more with chance p, until 180 have been
// given. Without the cap this would be 15 / (1 − 15p). The cap changes the fourteenth decimal.
export function freeSpinsPerBonus(p) {
  const memo = new Map();
  const expected = (remaining, given) => {
    if (remaining === 0) return 0;
    const key = remaining * 1000 + given;
    if (memo.has(key)) return memo.get(key);
    const more = given < FREE_SPIN_CAP ? expected(remaining - 1 + FREE_SPINS, given + FREE_SPINS) : expected(remaining - 1, given);
    const value = 1 + p * more + (1 - p) * expected(remaining - 1, given);
    memo.set(key, value);
    return value;
  };
  return expected(FREE_SPINS, FREE_SPINS);
}

// The exact RTP for a bet on the first `lines` lines. Every stop is weighted with the number of the 2^32 floats that
// give it. The expected payout of a line is summed over all 13^5 lines of five symbols, the chance of every number
// of scarabs over the five reels. With B the expected payout of a paid spin, W the part of it that comes from lines
// of five wilds, p the chance of three or more scarabs and N the free spins per bonus, a free spin returns 3B − 2W
// and a bet returns B + p × N × (3B − 2W).
export function enumerate({ lines = 20 } = {}) {
  const table = tableOf();
  const n = SYMBOLS.length;
  const weights = REELS.map((reel) => inputsPerIndex(reel.length));
  // inputs[reel][row][symbol]: how many floats put this symbol on this row of the reel.
  const inputs = REELS.map((reel, i) =>
    Array.from({ length: ROWS }, (_, row) => {
      const count = Array.from({ length: n }, () => 0n);
      reel.forEach((_, stop) => (count[CODES[i][(stop + row - 1 + reel.length) % reel.length]] += weights[i][stop]));
      return count;
    }),
  );
  const all = INPUTS ** 5n;
  let linePays = 0n;
  let fiveWildPays = 0n;
  for (let k = 0; k < lines; k++) {
    const l = LINES[k];
    const walk = (reel, index, ways) => {
      if (reel === 5) {
        const pays = table[index];
        if (pays > 0) linePays += ways * BigInt(pays);
        if (index === FIVE_WILDS) fiveWildPays += ways * BigInt(pays);
        return;
      }
      const count = inputs[reel][l[reel]];
      for (let s = 0; s < n; s++) if (count[s] > 0n) walk(reel + 1, index * n + s, ways * count[s]);
    };
    walk(0, 0, 1n);
  }
  // ways[k]: in how many of the 2^160 cases k scarabs are on the reels. A reel has one scarab, so it shows at most one.
  let ways = [1n];
  REELS.forEach((reel, i) => {
    let shown = 0n;
    reel.forEach((_, stop) => {
      for (let row = 0; row < ROWS; row++) if (CODES[i][(stop + row - 1 + reel.length) % reel.length] === SCATTER) shown += weights[i][stop];
    });
    const next = Array.from({ length: ways.length + 1 }, () => 0n);
    ways.forEach((w, k) => {
      next[k] += w * (INPUTS - shown);
      next[k + 1] += w * shown;
    });
    ways = next;
  });
  const scatterPays = ways.reduce((sum, w, k) => sum + w * BigInt(SCATTER_PAYS[k]), 0n);
  const bonus = ways.slice(SCATTERS_FOR_BONUS).reduce((sum, w) => sum + w, 0n);
  const base = toNumber(linePays + scatterPays * BigInt(lines), BigInt(lines) * all);
  const fromFiveWilds = toNumber(fiveWildPays, BigInt(lines) * all);
  const chanceOfBonus = toNumber(bonus, all);
  const perBonus = freeSpinsPerBonus(chanceOfBonus);
  const freeSpin = FREE_SPIN_MULTIPLIER * base - (FREE_SPIN_MULTIPLIER - 1) * fromFiveWilds;
  const rtp = base + chanceOfBonus * perBonus * freeSpin;
  return {
    lines,
    rtpLines: toNumber(linePays, BigInt(lines) * all),
    rtpScatters: toNumber(scatterPays, all),
    rtpPaidSpin: base,
    rtpFreeSpins: rtp - base,
    rtp,
    rtpIfFiveWildsWereTripledToo: base + chanceOfBonus * perBonus * FREE_SPIN_MULTIPLIER * base,
    rtpWithoutFreeSpinsDuringFreeSpins: base + chanceOfBonus * FREE_SPINS * freeSpin,
    chanceOfBonus,
    freeSpinsPerBonus: perBonus,
    expectedPayoutOfABonusInBets: perBonus * freeSpin,
    chanceOfFiveWildsOnALine: fromFiveWilds / PAYS.wild[5],
    chanceByScatters: ways.map((w) => toNumber(w, all)),
  };
}

// Every one of the 30 × 30 × 30 × 30 × 41 combinations of stops of a paid spin on 20 lines, each taken as equally
// likely: how often a spin pays anything, how often it pays the stake or more, and the highest payout of one spin.
export function allStops({ lines = 20 } = {}) {
  const sizes = REELS.map((r) => r.length);
  const stopList = [0, 0, 0, 0, 0];
  let combinations = 0;
  let paying = 0;
  let atLeastStake = 0;
  let bonus = 0;
  let total = 0;
  let highest = { multiplier: 0, stops: null };
  for (stopList[0] = 0; stopList[0] < sizes[0]; stopList[0]++)
    for (stopList[1] = 0; stopList[1] < sizes[1]; stopList[1]++)
      for (stopList[2] = 0; stopList[2] < sizes[2]; stopList[2]++)
        for (stopList[3] = 0; stopList[3] < sizes[3]; stopList[3]++)
          for (stopList[4] = 0; stopList[4] < sizes[4]; stopList[4]++) {
            const { multiplier, scatters } = quickSpin(stopList, lines);
            combinations += 1;
            total += multiplier;
            if (multiplier > 0) paying += 1;
            if (multiplier >= 1) atLeastStake += 1;
            if (scatters >= SCATTERS_FOR_BONUS) bonus += 1;
            if (multiplier > highest.multiplier) highest = { multiplier, stops: [...stopList] };
          }
  return { combinations, paying, hitFrequency: paying / combinations, chanceOfAtLeastTheStake: atLeastStake / combinations, chanceOfBonus: bonus / combinations, rtpPaidSpin: total / combinations, highest };
}

export { inputsPerIndex };
