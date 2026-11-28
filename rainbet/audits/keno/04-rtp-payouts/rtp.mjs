// Computes the exact RTP of every pay table; writes enumeration.json and rtp-by-config.csv. Usage: node rainbet/audits/keno/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BOARD, DRAWN } from "../../../provably-fair/keno.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const { tables } = read("04-rtp-payouts/pay-tables.json");

// Exact RTP of every table: the chance of h hits with k picks on a board of N with 10 drawn is
// C(k, h) × C(N − k, 10 − h) / C(N, 10).
const C = (n, k) => { if (k < 0 || k > n) return 0n; let r = 1n; for (let i = 1n; i <= BigInt(k); i++) r = (r * (BigInt(n) - BigInt(k) + i)) / i; return r; };
const hitChance = (n, k, h) => Number(C(k, h) * C(n - k, DRAWN - h)) / Number(C(n, DRAWN));
const rtpOf = (difficulty, k) => tables[difficulty][k].reduce((a, m, h) => a + m * hitChance(BOARD[difficulty], k, h), 0);
const rows = [];
for (const d of Object.keys(tables)) for (let k = 1; k <= 10; k++) rows.push({ difficulty: d, picks: k, rtp: rtpOf(d, k) });
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "difficulty,picks,rtp\n" + rows.map((r) => [r.difficulty, r.picks, r.rtp].join(",")).join("\n") + "\n");
const byDiff = Object.fromEntries(Object.keys(tables).map((d) => { const rs = rows.filter((r) => r.difficulty === d).map((r) => r.rtp); return [d, { min: Math.min(...rs), max: Math.max(...rs) }]; }));
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ tables: rows.length, byDifficulty: byDiff }, null, 2) + "\n");
console.log(`enumeration       ${rows.length} tables: ` + Object.entries(byDiff).map(([d, r]) => `${d} ${(r.min * 100).toFixed(4)}–${(r.max * 100).toFixed(4)}%`).join(", "));
