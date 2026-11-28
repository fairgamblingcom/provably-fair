// Proves the exact RTP of all 40 Keno rows (risk × picks, hypergeometric hit chances) and writes enumeration.json. Run: node duel/audits/keno/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { rtp } from "../../../provably-fair/keno.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const M = read("04-rtp-payouts/multipliers.json").multipliers;

const all = [];
for (const risk of Object.keys(M)) for (const p of Object.keys(M[risk])) all.push({ risk, picks: Number(p), rtp: rtp(M[risk][p]) });
const lo = all.reduce((a, b) => (b.rtp < a.rtp ? b : a));
const hi = all.reduce((a, b) => (b.rtp > a.rtp ? b : a));
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ rows: all.length, minRtp: lo, maxRtp: hi, perRow: all }, null, 2) + "\n");
console.log(`enumeration       ${all.length} rows, RTP ${(lo.rtp * 100).toFixed(6)}% to ${(hi.rtp * 100).toFixed(6)}% before the rakeback`);
