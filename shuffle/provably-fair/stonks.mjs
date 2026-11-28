// Shuffle Stonks.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Game Events", section "Stonks".
// Reference cases: shuffle/audits/stonks/02-rng/reference-cases.json.
import { createHmac } from "node:crypto";

export const ROUND_TICK_COUNT = 345_600; // 24 hours of ticks of 250 ms, numbered 0 to 345,599
export const START_PRICE = 1000;
export const VOLATILITY = 0.001; // standard deviation of the return of one tick
export const PRICE_DECIMALS = 10;
export const PAYOUT_SHARE = 0.98; // Stonks takes a fee of 2 % from every payout

// The inverse of the standard normal distribution. Shuffle's code takes it from a library. This repository uses no
// packages, so it is computed here from the definition, in fixed-point arithmetic with 34 decimals, and rounded to
// the nearest double. For p >= 0.5 it solves S(x) = (p − 0.5) × sqrt(2π) × exp(x² / 2) with Newton's method, where
// S(x) = x + x³/3 + x⁵/(3·5) + … is the series of (Φ(x) − 0.5) / φ(x). For p < 0.5 it uses the symmetry.
const SCALE = 10n ** 34n;
const mul = (a, b) => (a * b) / SCALE;
const div = (a, b) => (a * SCALE) / b;
const isqrt = (n) => {
  let x = BigInt(Math.floor(Math.sqrt(Number(n))));
  for (;;) {
    const y = (x + n / x) >> 1n;
    if (y === x || y === x + 1n || y === x - 1n) return y * y > n ? y - 1n : y;
    x = y;
  }
};
// π by Machin's formula, then sqrt(2π), both scaled.
const arctanInverse = (k) => {
  let term = SCALE / k;
  let sum = term;
  for (let n = 1n; term !== 0n; n++) {
    term /= k * k;
    sum += n % 2n === 1n ? -(term / (2n * n + 1n)) : term / (2n * n + 1n);
  }
  return sum;
};
const PI = 16n * arctanInverse(5n) - 4n * arctanInverse(239n);
const SQRT_2PI = isqrt(2n * PI * SCALE);
const exp = (y) => {
  let term = SCALE;
  let sum = SCALE;
  for (let n = 1n; term !== 0n; n++) {
    term = mul(term, y) / n;
    sum += term;
  }
  return sum;
};
const series = (x) => {
  const square = mul(x, x);
  let term = x;
  let sum = x;
  for (let n = 1n; term !== 0n; n++) {
    term = mul(term, square) / (2n * n + 1n);
    sum += term;
  }
  return sum;
};
const toScaled = (number) => BigInt(Math.round(number * 1e15)) * (SCALE / 10n ** 15n);
// p as an exact fraction numerator / denominator, so the float of a tick enters without rounding.
export function normalQuantile(numerator, denominator) {
  const lower = 2n * numerator < denominator;
  const q = lower ? denominator - numerator : numerator;
  const excess = div(q * SCALE, denominator * SCALE) - SCALE / 2n; // q − 0.5, scaled
  if (excess === 0n) return 0;
  // A first guess with an error below 0.00045 (Abramowitz and Stegun 26.2.23).
  const t = Math.sqrt(-2 * Math.log(Number(denominator - q) / Number(denominator)));
  let x = toScaled(t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t * t * t));
  if (x <= 0n) x = SCALE / 1000n;
  for (let i = 0; i < 8; i++) {
    const step = series(x) - mul(mul(excess, SQRT_2PI), exp(mul(x, x) / 2n));
    x -= step;
    if (step > -(10n ** 6n) && step < 10n ** 6n) break;
  }
  const text = x.toString().padStart(35, "0");
  const value = Number(`${text.slice(0, -34)}.${text.slice(-34)}`);
  return lower ? -value : value;
}

// Every tick has its own HMAC: key = the hash of the round, message = "<bitcoin block hash>:<tick>". The first four
// bytes, read as a little-endian integer, give a number from 0 to 2^32 − 1.
export const randomNumber = (roundHash, bitcoinBlockHash, tick) => createHmac("sha256", roundHash).update(`${bitcoinBlockHash}:${tick}`).digest().readUInt32LE(0);

// The return of a tick: the integer is mapped to the middle of its slot in (0, 1), and the inverse of the normal
// distribution with mean 0 and standard deviation 0.1 % turns it into a return.
export const tickReturn = (integer) => 0 + VOLATILITY * normalQuantile(2n * BigInt(integer) + 1n, 2n ** 33n);

// A double as an exact decimal fraction [digits, decimals], from its shortest decimal form, as a decimal library reads it.
function decimalOf(number) {
  let [mantissa, exponent = "0"] = number.toExponential().split("e");
  const negative = mantissa.startsWith("-");
  mantissa = mantissa.replace("-", "");
  const [whole, fraction = ""] = mantissa.split(".");
  let digits = BigInt(whole + fraction);
  let decimals = fraction.length - Number(exponent);
  if (decimals < 0) {
    digits *= 10n ** BigInt(-decimals);
    decimals = 0;
  }
  return [negative ? -digits : digits, decimals];
}
// Prices are kept as integers in units of 10^-10. next = price × (1 + return), rounded half up to ten decimals.
const UNIT = 10n ** BigInt(PRICE_DECIMALS);
export function nextPrice(price, integer) {
  const [digits, decimals] = decimalOf(tickReturn(integer));
  const scale = 10n ** BigInt(decimals);
  const product = price * (scale + digits);
  return (2n * product + scale) / (2n * scale);
}
export const priceText = (price) => {
  const text = price.toString().padStart(PRICE_DECIMALS + 1, "0");
  return Number(`${text.slice(0, -PRICE_DECIMALS)}.${text.slice(-PRICE_DECIMALS)}`);
};

// The prices of the ticks 0 to `lastTick` of a round. Tick 0 is always 1000. The random number of tick t moves the
// price to tick t + 1. `from` cuts the list: only the prices from that tick on are returned.
export function prices(roundHash, bitcoinBlockHash, lastTick, from = 0) {
  let price = BigInt(START_PRICE) * UNIT;
  const list = from === 0 ? [price] : [];
  for (let tick = 0; tick < lastTick; tick++) {
    price = nextPrice(price, randomNumber(roundHash, bitcoinBlockHash, tick));
    if (tick + 1 >= from) list.push(price);
  }
  return list.map(priceText);
}

// The price move against a bet, as a share of the entry price, that closes it at a given leverage: a little less
// than 1 / leverage, by a buffer measured in standard deviations of a tick.
export function bustMove(leverage) {
  const leverageTimesSigma = leverage * VOLATILITY;
  const bufferSigmas = leverageTimesSigma < 0.175 ? 0.64 : 0.5906 + 0.442 * (leverageTimesSigma - 0.463) ** 2;
  return 1 / leverage - bufferSigmas * VOLATILITY;
}
