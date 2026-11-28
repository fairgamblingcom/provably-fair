// Shuffle Mines.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Game Events", section "Mines".
// Reference cases: shuffle/audits/mines/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

// The board has 25 tiles, numbered 0 to 24. The game shows them column by column: tiles 0 to 4 are the left column
// from top to bottom, tiles 5 to 9 the next one. The player sets 1 to 24 mines.
export const TILES = 25;
export const RETURN = 0.99;

// One float per mine. value = floor(float × tiles left) counts through the tiles that hold no mine yet: value 0 is
// the lowest of them. The loop is the one of Shuffle's documentation. The mines come out in the order Shuffle
// reports them.
export function result(serverSeed, clientSeed, nonce, { mines }) {
  const placed = [];
  const draws = floats(serverSeed, clientSeed, nonce, mines).map((float, index) => {
    const value = Math.floor(float * (TILES - index));
    let tile = value;
    for (let i = 0; i <= tile; i++) if (placed.includes(i)) tile += 1;
    placed.push(tile);
    return { float, tilesLeft: TILES - index, value, tile };
  });
  return { draws, mines: placed };
}

const gcd = (a, b) => (b === 0n ? a : gcd(b, a % b));

// The multiplier after `gems` safe tiles with `mines` mines as an exact fraction: 0.99 divided by the chance to
// reveal that many safe tiles in a row, 99/100 × (25 × 24 × …) / ((25 − mines) × (24 − mines) × …). The game shows it
// with two decimals, cut off, and pays the stake times the full value.
export function multiplierFraction({ mines }, gems) {
  let numerator = 99n;
  let denominator = 100n;
  for (let i = 0; i < gems; i++) {
    numerator *= BigInt(TILES - i);
    denominator *= BigInt(TILES - mines - i);
  }
  const divisor = gcd(numerator, denominator);
  return [numerator / divisor, denominator / divisor];
}
export const multiplier = (settings, gems) => {
  const [numerator, denominator] = multiplierFraction(settings, gems);
  return Number(numerator) / Number(denominator);
};
// The fraction as a decimal string with `digits` significant digits, rounded half up, as Shuffle's server sends it.
export function multiplierText(settings, gems, digits = 21) {
  const [numerator, denominator] = multiplierFraction(settings, gems);
  const whole = (numerator / denominator).toString();
  const places = digits - whole.length;
  const scaled = (numerator * 10n ** BigInt(places + 1)) / denominator;
  const rounded = ((scaled + 5n) / 10n).toString().padStart(places + 1, "0");
  const text = `${rounded.slice(0, rounded.length - places)}.${rounded.slice(rounded.length - places)}`;
  return text.replace(/\.?0+$/, "");
}

// The outcome of a round in which the player reveals `picks` in this order and then cashes out. The round is lost
// at the first mine.
export function play(mines, picks) {
  let gems = 0;
  for (const tile of picks) {
    if (mines.includes(tile)) return { lost: true, gems };
    gems += 1;
  }
  return { lost: false, gems };
}

const choose = (n, k) => {
  let value = 1n;
  for (let i = 0n; i < BigInt(k); i++) value = (value * (BigInt(n) - i)) / (i + 1n);
  return value;
};

// How far the chance of any outcome can lie from the chance with perfectly even draws, as a share of that chance.
// With n tiles left a value is produced by floor(2^32 / n) or one more of the 2^32 floats.
export const maxRelativeDeviation = (mines) => {
  let factor = 1;
  for (let n = TILES; n > TILES - mines; n--) factor *= 1 + n / 2 ** 32;
  return factor - 1;
};

// Chance and RTP of one plan { mines, gems }: reveal `gems` tiles, then cash out. With even draws the chance that
// `gems` given tiles are all safe is C(25 − gems, mines) / C(25, mines), and the multiplier is 0.99 divided by it.
export function enumerate({ mines, gems }) {
  const safe = choose(TILES - gems, mines);
  const all = choose(TILES, mines);
  const [numerator, denominator] = multiplierFraction({ mines }, gems);
  const chance = Number(safe) / Number(all);
  return { mines, gems, chance, multiplier: Number(numerator) / Number(denominator), rtp: Number(safe * numerator) / Number(all * denominator), maxRelativeDeviation: maxRelativeDeviation(mines) };
}
