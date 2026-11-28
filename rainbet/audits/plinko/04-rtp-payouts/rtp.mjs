// Computes the exact RTP of every table; writes enumeration.json and rtp-by-config.csv. Usage: node rainbet/audits/plinko/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const { tables } = read("04-rtp-payouts/pay-tables.json");
const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
const bucketChance = (rows, k) => C(rows, k) / 2 ** rows;

// Exact RTP of every Low, Medium and High table: bucket k is reached with C(rows, k) / 2^rows. Rain also pays from
// rain buckets whose extra multiplier (2x to 100x) has weights Rainbet does not publish: only the share without them is
// computed.
const rows = [];
for (const risk of Object.keys(tables)) for (const r of Object.keys(tables[risk])) {
  const t = tables[risk][r];
  const rtp = t.reduce((a, m, k) => a + (m === "rain" ? 0 : m * bucketChance(+r, k)), 0);
  const rainChance = t.reduce((a, m, k) => a + (m === "rain" ? bucketChance(+r, k) : 0), 0);
  rows.push({ risk, rows: +r, rtp, rainChance });
}
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "risk,rows,rtpWithoutRainBuckets,chanceOfARainBucket\n" + rows.map((r) => [r.risk, r.rows, r.rtp, r.rainChance].join(",")).join("\n") + "\n");
const fixed = rows.filter((r) => r.risk !== "rain").map((r) => r.rtp);
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ tables: rows.length, lowMediumHigh: { min: Math.min(...fixed), max: Math.max(...fixed) }, rain: rows.filter((r) => r.risk === "rain").map((r) => ({ rows: r.rows, rtpWithoutRainBuckets: r.rtp, chanceOfARainBucket: r.rainChance })) }, null, 2) + "\n");
console.log(`enumeration       27 tables of Low, Medium and High: RTP ${(Math.min(...fixed) * 100).toFixed(4)}% to ${(Math.max(...fixed) * 100).toFixed(4)}%; Rain without its rain buckets ` + rows.filter((r) => r.risk === "rain").map((r) => `${r.rows}:${(r.rtp * 100).toFixed(1)}%`).join(" "));
