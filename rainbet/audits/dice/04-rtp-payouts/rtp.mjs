// Computes the exact RTP of every win chance from 0.01 % to 98.00 %; writes enumeration.json and rtp-by-config.csv. Usage: node rainbet/audits/dice/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RANGE } from "../../../provably-fair/dice.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));

// The multiplier the game shows for a chance of n hundredths of a percent, and what a win paid at a bet of 0.10.
const multiplierOf = (n) => Math.round((9900 / n) * 1e4) / 1e4;
const paidAt010 = (m) => Math.floor(Math.round(0.1 * m * 1e8) / 1e4) / 1e4;

// Exact RTP of every chance from 0.01 % to 98.00 %. Every roll from 0 to 9,999 is equally likely, so a chance of n
// hundredths of a percent wins on n rolls. Over and under give the same n rolls for the same chance.
const rows = [];
for (let n = 1; n <= 9800; n++) {
  const m = multiplierOf(n);
  rows.push({ chance: n / 100, multiplier: m, rtpByMultiplier: (n / RANGE) * m, rtpPaidAt010: (n / RANGE) * paidAt010(m) * 10 });
}
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "chancePercent,multiplier,rtpByTheShownMultiplier,rtpAsPaidAt0.10\n" + rows.map((r) => [r.chance, r.multiplier, r.rtpByMultiplier, r.rtpPaidAt010].join(",")).join("\n") + "\n");
const ext = (k, f) => rows.reduce((a, b) => (f(b[k], a[k]) ? b : a));
const lo = ext("rtpPaidAt010", (x, y) => x < y), hi = ext("rtpPaidAt010", (x, y) => x > y);
const loM = ext("rtpByMultiplier", (x, y) => x < y), hiM = ext("rtpByMultiplier", (x, y) => x > y);
const exactly99 = rows.filter((r) => Math.abs(r.rtpPaidAt010 - 0.99) < 1e-12).length;
writeFileSync(
  `${audit}04-rtp-payouts/enumeration.json`,
  JSON.stringify({ rolls: RANGE, chances: rows.length, byTheShownMultiplier: { min: loM.rtpByMultiplier, atChance: loM.chance, max: hiM.rtpByMultiplier, atMaxChance: hiM.chance }, asPaidAt010: { min: lo.rtpPaidAt010, atChance: lo.chance, max: hi.rtpPaidAt010, atMaxChance: hi.chance, chancesAtExactly99: exactly99 } }, null, 2) + "\n",
);
console.log(`enumeration       9,800 chances: by the shown multiplier ${(loM.rtpByMultiplier * 100).toFixed(4)}% to ${(hiM.rtpByMultiplier * 100).toFixed(4)}%, as paid at 0.10 ${(lo.rtpPaidAt010 * 100).toFixed(4)}% (at ${lo.chance}%) to ${(hi.rtpPaidAt010 * 100).toFixed(4)}%, exactly 99% at ${exactly99} chances`);
