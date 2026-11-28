// Computes the exact RTP of every number of coins and minimum; writes enumeration.json and rtp-by-config.csv. Usage: node rainbet/audits/coinflip/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(new URL("../", import.meta.url));

// The chance of at least k of n coins on the picked side, and the multiplier the game shows: 0.98 divided by it,
// cut off after four decimals.
const binom = (n, k) => { let r = 1n; for (let i = 1n; i <= BigInt(k); i++) r = (r * (BigInt(n) - BigInt(k) + i)) / i; return r; };
const winning = (n, k) => { let w = 0n; for (let j = k; j <= n; j++) w += binom(n, j); return w; };
const chance = (n, k) => Number(winning(n, k)) / 2 ** n;
const multiplierOf = (n, k) => Math.floor((0.98 / chance(n, k)) * 1e4 + 1e-9) / 1e4;

// Exact RTP of every setting the game allows: n from 1 to 20 coins, k at least so that the chance is at most 75 %.
const rows = [];
for (let n = 1; n <= 20; n++) for (let k = 1; k <= n; k++) {
  const p = chance(n, k);
  if (p > 0.75 + 1e-12) continue;
  const m = multiplierOf(n, k);
  rows.push({ coins: n, min: k, chance: p, multiplier: m, rtp: p * m });
}
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "coins,min,chance,multiplier,rtp\n" + rows.map((r) => [r.coins, r.min, r.chance, r.multiplier, r.rtp].join(",")).join("\n") + "\n");
const lo = rows.reduce((a, b) => (b.rtp < a.rtp ? b : a)), hi = rows.reduce((a, b) => (b.rtp > a.rtp ? b : a));
const at98 = rows.filter((r) => Math.abs(r.rtp - 0.98) < 1e-12).length;
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ settings: rows.length, minRtp: lo.rtp, lowest: { coins: lo.coins, min: lo.min }, maxRtp: hi.rtp, settingsAtExactly98: at98 }, null, 2) + "\n");
console.log(`enumeration       ${rows.length} settings, RTP ${(lo.rtp * 100).toFixed(4)}% (${lo.coins} coins, at least ${lo.min}) to ${(hi.rtp * 100).toFixed(4)}%, exactly 98% at ${at98}`);
