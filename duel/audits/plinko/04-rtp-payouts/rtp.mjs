// Proves the exact RTP of all 27 Plinko tables (binomial bucket chances times the multipliers) and writes enumeration.json. Run: node duel/audits/plinko/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { rtp } from "../../../provably-fair/plinko.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const TABLES = read("04-rtp-payouts/payout-tables.json").payout_tables;

// Bucket k of n rows is reached with chance C(n, k) / 2^n; RTP = sum of chance × multiplier.
const all = [];
for (const rows of Object.keys(TABLES)) for (const risk of ["low", "medium", "high"]) all.push({ risk, rows: Number(rows), rtp: rtp(TABLES[rows][risk], Number(rows)) });
const lo = all.reduce((a, b) => (b.rtp < a.rtp ? b : a));
const hi = all.reduce((a, b) => (b.rtp > a.rtp ? b : a));
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ tables: all.length, minRtp: lo, maxRtp: hi, perTable: all }, null, 2) + "\n");
console.log(`enumeration       27 tables, RTP ${(lo.rtp * 100).toFixed(6)}% to ${(hi.rtp * 100).toFixed(6)}% before the rakeback`);
