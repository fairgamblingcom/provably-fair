// Computes the RTP of the first guess on every card and bounds for longer games; writes enumeration.json and first-guess.csv. Usage: node rainbet/audits/hilo/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(new URL("../", import.meta.url));
const MAX_PAYOUT = 500_000, MAX_BET = 50_000, EDGE = "0.96";
const RANK = { A: 1, T: 10, J: 11, Q: 12, K: 13 };
const rankOf = (card) => RANK[card[0]] ?? Number(card[0]);

// The multiplier, as the server computes it: the fair factor 13 / d as a decimal with 20 places (rounded half up); on
// the first guess (multiplier 1) it is multiplied by 0.96; the exact product with the current multiplier is rounded half
// up to two decimals. The win chance shown is 100 / factor, rounded down to two decimals. (The game's page code turns the
// factor into a binary number first, which shows 2.66x instead of 2.67x for 1.23x times 13/6; the server sends 2.67x.)
const divisor = (card, action) => {
  const r = rankOf(card);
  if (action === "higher-same") return 14 - r;
  if (action === "lower-same") return r;
  if ((action === "higher" && r === 1) || (action === "lower" && r === 13)) return 12;
  if (action === "same" && (r === 1 || r === 13)) return 1;
  throw new Error(`no ${action} on ${card}`);
};
const actionsOn = (card) => (rankOf(card) === 1 ? ["higher", "same"] : rankOf(card) === 13 ? ["lower", "same"] : ["higher-same", "lower-same"]);
const factorString = (d) => { const q = ((13n * 10n ** 21n) / BigInt(d) + 5n) / 10n; return `${q / 10n ** 20n}.${String(q % 10n ** 20n).padStart(20, "0")}`; };
const decMul = (a, b) => {
  const [ai, af = ""] = a.split("."), [bi, bf = ""] = b.split(".");
  const s = (BigInt(ai + af) * BigInt(bi + bf)).toString().padStart(af.length + bf.length + 1, "0");
  const k = af.length + bf.length;
  return k ? `${s.slice(0, s.length - k)}.${s.slice(s.length - k)}` : s;
};
const halfUp2 = (x) => { const [i, f = ""] = x.split("."); let c = BigInt(i + (f + "00").slice(0, 2)); if ((f[2] ?? "0") >= "5") c += 1n; return Number(c) / 100; };
const multiplier = (d, previous) => {
  let r = factorString(d);
  if (previous === 1) r = decMul(r, EDGE);
  return halfUp2(decMul(r, String(previous)));
};
const winPercentage = (d) => Math.floor((10000 * d) / 13) / 100;

// RTP. First guess on each card: multiplier times the chance d / 13. A longer game multiplies fair factors, so its
// RTP is 0.96 times an average of the rounding ratios round(m f) / (m f) along the winning paths; the lowest and highest
// product of those ratios over every path of up to four guesses bound every way of playing up to four guesses. The
// maximum payout caps the win at 500,000 / bet; at the highest bet of 50,000 that is 10x.
const cards = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K"];
const first = [];
for (const card of cards) for (const a of actionsOn(card)) {
  const d = divisor(card, a), m = multiplier(d, 1);
  first.push({ card, action: a, winChance: d / 13, multiplier: m, winPercentage: winPercentage(d), rtp: (m * d) / 13, rtpAtMaxBet: (Math.min(m, MAX_PAYOUT / MAX_BET) * d) / 13 });
}
writeFileSync(`${audit}04-rtp-payouts/first-guess.csv`, "card,action,winChance,multiplier,winPercentageShown,rtp,rtpAtMaxBet\n" + first.map((r) => [r.card, r.action, r.winChance, r.multiplier, r.winPercentage, r.rtp, r.rtpAtMaxBet].join(",")).join("\n") + "\n");
const depth = [];
let level = [{ m: 1, ratio: 1 }];
for (let k = 1; k <= 4; k++) {
  const next = new Map();
  for (const s of level) for (let d = 1; d <= 12; d++) {
    const m = multiplier(d, s.m);
    const ratio = (s.ratio * m) / ((s.m === 1 ? 0.96 : s.m) * (13 / d));
    const key = `${m}`;
    const cur = next.get(key);
    if (!cur) next.set(key, { m, lo: ratio, hi: ratio });
    else { cur.lo = Math.min(cur.lo, ratio); cur.hi = Math.max(cur.hi, ratio); }
  }
  level = [];
  let lo = Infinity, hi = 0;
  for (const v of next.values()) { lo = Math.min(lo, v.lo); hi = Math.max(hi, v.hi); level.push({ m: v.m, ratio: v.lo }, { m: v.m, ratio: v.hi }); }
  depth.push({ guesses: k, rtpMin: 0.96 * lo, rtpMax: 0.96 * hi, multipliers: next.size });
}
const fr = first.map((r) => r.rtp);
const capped = first.filter((r) => r.multiplier > MAX_PAYOUT / MAX_BET);
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ firstGuess: { options: first.length, min: Math.min(...fr), max: Math.max(...fr) }, boundsByGuesses: depth, maxPayout: MAX_PAYOUT, maxBet: MAX_BET, firstGuessesCappedAtMaxBet: capped.map((r) => ({ card: r.card, action: r.action, multiplier: r.multiplier, rtpAtMaxBet: r.rtpAtMaxBet })) }, null, 2) + "\n");
console.log(`enumeration       first guess ${(Math.min(...fr) * 100).toFixed(4)}% to ${(Math.max(...fr) * 100).toFixed(4)}%; up to 4 guesses ${(depth.at(-1).rtpMin * 100).toFixed(4)}% to ${(Math.max(...depth.map((x) => x.rtpMax)) * 100).toFixed(4)}%; ${capped.length} first guesses capped at the highest bet`);
