// Computes the exact RTP of all 40 payout rows, writes rtp-by-config.csv and enumeration.json. Usage: node gamdom/audits/keno/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { enumerate } from "../../../provably-fair/keno.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const all = [];
for (const risk of ["classic", "low", "medium", "high"]) for (let p = 1; p <= 10; p++) all.push(enumerate(risk, p));
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "risk,picked,rtp,maxMultiplier\n" + all.map((e) => [e.risk, e.picks, e.rtp, e.maxMultiplier].join(",")).join("\n") + "\n");
const lo = all.reduce((a, b) => (b.rtp < a.rtp ? b : a));
const hi = all.reduce((a, b) => (b.rtp > a.rtp ? b : a));
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ rows: all.length, minRtp: lo, maxRtp: hi, perRow: all }, null, 2) + "\n");
console.log(`enumeration       40 rows, RTP ${(lo.rtp * 100).toFixed(4)}% (${lo.risk} ${lo.picks}) to ${(hi.rtp * 100).toFixed(4)}% (${hi.risk} ${hi.picks})`);
