// Computes the exact RTP of every setting of Shuffle Plinko and writes it next to this script. Run: node shuffle/audits/plinko/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { RISKS, ROWS, enumerate } from "../../../provably-fair/plinko.mjs";

// Exact chance of every bucket and exact RTP of every setting.
const settings = RISKS.flatMap((risk) => ROWS.map((rows) => ({ risk, rows })));
const exact = settings.map(enumerate);
const rtps = exact.map((e) => e.rtp);
const at = (value) => exact.filter((e) => e.rtp === value).map((e) => `${e.risk} ${e.rows}`);
writeFileSync(new URL("rtp-by-config.csv", import.meta.url), "risk,rows,paths,maxMultiplier,chanceOfMaxMultiplier,rtp\n" + exact.map((e) => [e.risk, e.rows, e.paths, e.maxMultiplier, 2 / e.paths, e.rtp].join(",")).join("\n") + "\n");
writeFileSync(
  new URL("enumeration.json", import.meta.url),
  JSON.stringify({ settings: exact.length, minRtp: Math.min(...rtps), maxRtp: Math.max(...rtps), lowest: at(Math.min(...rtps)), highest: at(Math.max(...rtps)), meanRtp: rtps.reduce((a, b) => a + b, 0) / rtps.length, buckets: exact }, null, 2) + "\n",
);
console.log(`enumeration       ${exact.length} settings, RTP ${(Math.min(...rtps) * 100).toFixed(4)}% to ${(Math.max(...rtps) * 100).toFixed(4)}%`);
