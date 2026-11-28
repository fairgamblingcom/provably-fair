// Rainbet Plinko.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "Plinko", "Current Logic".
import { uint32Stream, gameStream, unbiasedInt } from "./core.mjs";

// The multiplier tables in Rainbet's verifier code are placeholders (every bucket 1; rain has -1 in buckets 1 and 7).
// The real payouts are not in the code. Pass real tables as `configs` to use them.
export const PLINKO_CONFIGS = {
  low: { 8: [1, 1, 1, 1, 1, 1, 1, 1, 1] },
  medium: { 8: [1, 1, 1, 1, 1, 1, 1, 1, 1] },
  high: { 8: [1, 1, 1, 1, 1, 1, 1, 1, 1] },
  rain: { 8: [1, -1, 1, 1, 1, 1, 1, -1, 1] },
};
export const PLINKO_RAIN_MULTIPLIERS = [{ multiplier: 1, weight: 50 }, { multiplier: 1, weight: 50 }];

// HMAC-SHA256 stream, message "clientSeed:nonce:plinko"; in rain mode "clientSeed:nonce:roundIndex:plinko".
// One bit per row, taken from the most significant bit of each 32-bit number downward (32 rows per number);
// 0 = left, 1 = right. The bucket is the number of right moves.
export function plinkoPath(serverSeed, clientSeed, nonce, rows, roundIndex = null) {
  const total = roundIndex === null ? `${nonce}` : `${nonce}:${roundIndex}`;
  const stream = gameStream(serverSeed, clientSeed, total, "plinko");
  const path = [];
  let buffer = 0, bits = 0;
  while (path.length < rows) {
    if (bits === 0) { buffer = stream.next().value; bits = 32; }
    path.push((buffer >>> (bits - 1)) & 1);
    bits--;
  }
  return path;
}
export const plinkoBucket = (path) => path.reduce((a, b) => a + b, 0);

// Exact decimal arithmetic on numbers as the JS number prints them (what decimal.js does with a number). decimal.js
// rounds every product to 20 significant digits (half up) before the floor to 2 decimals; reproduced here.
function toDec(n) {
  const m = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]\d+))?$/i.exec(String(n));
  if (!m) throw new Error(`unsupported number ${n}`);
  const frac = m[3] ?? "", exp = Number(m[4] ?? 0);
  let v = BigInt(m[2] + frac) * (m[1] ? -1n : 1n), s = frac.length - exp;
  if (s < 0) { v *= 10n ** BigInt(-s); s = 0; }
  return { v, s };
}
function mulFloor2(a, b) {
  const x = toDec(a), y = toDec(b);
  let v = x.v * y.v, scale = x.s + y.s;
  const neg = v < 0n;
  let abs = neg ? -v : v;
  const digits = abs.toString().length;
  if (digits > 20) {
    const cut = 10n ** BigInt(digits - 20);
    abs = (abs + cut / 2n) / cut;
    scale -= digits - 20;
    if (scale < 0) { abs *= 10n ** BigInt(-scale); scale = 0; }
  }
  v = neg ? -abs : abs;
  const div = 10n ** BigInt(Math.max(scale - 2, 0));
  let q = v / div;
  if (v % div !== 0n && v < 0n) q -= 1n;
  if (scale < 2) q *= 10n ** BigInt(2 - scale);
  const qn = q < 0n, qa = (qn ? -q : q).toString().padStart(3, "0");
  return Number((qn ? "-" : "") + qa.slice(0, -2) + "." + qa.slice(-2));
}

// Weighted draw: weights scaled by 10^6, ticket = unbiased int below the total from the stream with message
// "clientSeed:nonce:roundIndex:rain:plinko".
function pickRain(serverSeed, clientSeed, nonce, roundIndex, segments) {
  const scaled = segments.map(({ multiplier, weight }) => {
    if (!Number.isFinite(weight) || weight <= 0) throw new Error(`Invalid weight for value ${multiplier}`);
    const str = String(weight), decimals = str.includes(".") ? str.length - str.indexOf(".") - 1 : 0;
    if (decimals > 6) throw new Error(`Weight for value ${multiplier} exceeds max 6 decimals`);
    return Number(BigInt(toDec(weight).v) * 10n ** BigInt(6 - toDec(weight).s));
  });
  const totalWeight = scaled.reduce((a, b) => a + b, 0);
  const ticket = unbiasedInt(uint32Stream(serverSeed, `${clientSeed}:${nonce}:${roundIndex}:rain:plinko`), totalWeight);
  let cum = 0;
  for (let i = 0; i < scaled.length; i++) { cum += scaled[i]; if (ticket < cum) return segments[i].multiplier; }
  throw new Error("Weighted selection logic failure");
}

// Same inputs as determineResultDetails; returns the ball details. In rain mode a ball landing in a -1 bucket draws a
// rain multiplier and drops the next ball (roundIndex + 1, up to 50). accumulatedMultiplier = previous * multiplier,
// floored to 2 decimals.
export function plinko({ serverSeed, clientSeed, nonce, difficulty = "low", rowCount = 8, configs = PLINKO_CONFIGS, rain = PLINKO_RAIN_MULTIPLIERS }) {
  const balls = [];
  for (let roundIndex = 0; ; roundIndex++) {
    if (roundIndex > 50) throw new Error("Rain recursion overflow");
    const last = balls[balls.length - 1];
    const ballPath = plinkoPath(serverSeed, clientSeed, nonce, rowCount, difficulty === "rain" ? roundIndex : null);
    const multipliers = configs[difficulty]?.[rowCount];
    if (!multipliers) throw new Error(`Could not find multipliers for rowCount=${rowCount} and difficulty=${difficulty}`);
    const bucketIndex = plinkoBucket(ballPath);
    const bucketMultiplier = multipliers[bucketIndex];
    if (bucketMultiplier == null) throw new Error(`Could not find multiplier for bucketIndex=${bucketIndex}`);
    if (bucketMultiplier !== -1) {
      const accumulatedMultiplier = last ? mulFloor2(last.accumulatedMultiplier, bucketMultiplier) : bucketMultiplier;
      balls.push({ ballPath, bucketIndex, bucketMultiplier, accumulatedMultiplier, rouletteMultiplier: null });
      return balls;
    }
    const rouletteMultiplier = pickRain(serverSeed, clientSeed, nonce, roundIndex, rain);
    const accumulatedMultiplier = last ? mulFloor2(last.accumulatedMultiplier, rouletteMultiplier) : rouletteMultiplier;
    balls.push({ ballPath, bucketIndex, bucketMultiplier, accumulatedMultiplier, rouletteMultiplier });
  }
}
