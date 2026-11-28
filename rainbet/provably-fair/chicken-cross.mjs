// Rainbet Chicken Cross.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "Chicken Cross", "Current Logic".
import { gameStream, UINT32 } from "./core.mjs";

export const difficulties = {
  easy: { maxRounds: 24, difficultyFactor: 1 },
  medium: { maxRounds: 22, difficultyFactor: 3 },
  hard: { maxRounds: 20, difficultyFactor: 5 },
  expert: { maxRounds: 15, difficultyFactor: 10 },
};

// Exact decimal.js arithmetic (precision 20 significant digits, ROUND_HALF_UP) on non-negative values c * 10^e with
// BigInt c. Every operation is correctly rounded to 20 significant digits, as decimal.js does.
const PRECISION = 20;
const pow10 = (n) => 10n ** BigInt(n);
const dec = (c, e = 0) => rnd(BigInt(c), e);
function rnd(c, e) {
  const digits = c.toString().length;
  if (c === 0n || digits <= PRECISION) return { c, e };
  const drop = digits - PRECISION;
  let q = c / pow10(drop);
  if ((c % pow10(drop)) * 2n >= pow10(drop)) q += 1n;
  return { c: q, e: e + drop };
}
const mul = (a, b) => rnd(a.c * b.c, a.e + b.e);
function div(a, b) {
  const shift = Math.max(0, PRECISION + 5 + b.c.toString().length - a.c.toString().length);
  return rnd((a.c * pow10(shift)) / b.c, a.e - b.e - shift);
}
function cmp(a, b) {
  const e = Math.min(a.e, b.e);
  const x = a.c * pow10(a.e - e), y = b.c * pow10(b.e - e);
  return x < y ? -1 : x > y ? 1 : 0;
}
// 1 − x for 0 < x < 1.
const oneMinus = (x) => rnd(pow10(-x.e) - x.c, x.e);
function toDecimalPlaces(a, places, mode) {
  if (-a.e <= places) return a;
  const drop = -a.e - places;
  let q = a.c / pow10(drop);
  const r = a.c % pow10(drop);
  if (mode === "half-up" && r * 2n >= pow10(drop)) q += 1n;
  return { c: q, e: -places };
}
export function toString(a) {
  let s = a.c.toString();
  if (a.e >= 0) return s === "0" ? "0" : s + "0".repeat(a.e);
  s = s.padStart(-a.e + 1, "0");
  const i = s.length + a.e;
  return `${s.slice(0, i)}.${s.slice(i)}`.replace(/\.?0+$/, "");
}

const HOUSE_EDGE = dec(4, -2);
const RTP = dec(96, -2);

// decimal.js combination(n, r) as written in the code: k = min(r, n − r) and each step multiplies and divides, rounded
// to 20 digits every step.
function combination(n, r) {
  const k = Math.min(r, n - r);
  let result = dec(1);
  for (let i = 1; i <= k; i++) result = div(mul(result, dec(n - k + i)), dec(i));
  return result;
}

// Multiplier of surviving `rounds` lanes: (1 − 0.04) / (C(safe, rounds) / C(total, rounds)), 2 decimals half up.
export function survivalMultiplier(difficulty, rounds) {
  const { maxRounds, difficultyFactor } = difficulties[difficulty];
  const total = difficultyFactor + maxRounds;
  const probability = div(combination(maxRounds, rounds), combination(total, rounds));
  return toDecimalPlaces(div(oneMinus(HOUSE_EDGE), probability), 2, "half-up");
}

// HMAC-SHA256 stream with message "clientSeed:nonce:chicken-cross"; only the first 32-bit number v is used.
// hiddenMultiplier = 2^32 / (v + 1) * 0.96. The round is won when hiddenMultiplier >= the round multiplier.
// Returns the multiplier (0 on a loss), the hidden multiplier and winPercentage as in the code.
export function chickenCross(serverSeed, clientSeed, nonce, difficulty, round) {
  const v = gameStream(serverSeed, clientSeed, nonce, "chicken-cross").next().value;
  const hidden = mul(div(dec(UINT32), dec(BigInt(v) + 1n)), RTP);
  const roundMultiplier = survivalMultiplier(difficulty, round);
  const isWin = cmp(hidden, roundMultiplier) >= 0;
  const winPercentage = toDecimalPlaces(div(dec(96), roundMultiplier), 4, "floor");
  return {
    multiplier: isWin ? Number(toString(roundMultiplier)) : 0,
    roundMultiplier: toString(roundMultiplier),
    hiddenMultiplier: toString(hidden),
    winPercentage: toString(winPercentage),
  };
}

// Exact probability that a round is won: the number of v in [0, 2^32) with hidden(v) >= m, found by binary search
// on the exact decimal comparison (hidden is non-increasing in v). Returns [wins, 2^32].
export function winCount(difficulty, round) {
  const m = survivalMultiplier(difficulty, round);
  const wins = (v) => cmp(mul(div(dec(UINT32), dec(BigInt(v) + 1n)), RTP), m) >= 0;
  if (!wins(0)) return [0, UINT32];
  let lo = 0, hi = UINT32 - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    if (wins(mid)) lo = mid; else hi = mid - 1;
  }
  return [lo + 1, UINT32];
}
