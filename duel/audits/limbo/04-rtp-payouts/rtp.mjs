// Proves the exact RTP of Limbo targets from 1.01x to 100,000x and writes rtp-by-config.csv and enumeration.json. Run: node duel/audits/limbo/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { enumerate } from "../../../provably-fair/limbo.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));

// Every target from 1.01 to 1,000 in steps of 0.01, then 1 % steps up to 100,000. For each target, enumerate() finds
// the last 32-bit value that still wins, so chance = (that value + 1) / 2^32 and RTP = target × chance.
const targets = [];
for (let h = 101; h <= 100000; h++) targets.push(h / 100);
for (let t = 1001; t <= 100000; t = Math.ceil(t * 1.01)) targets.push(t);
targets.push(100000);
const rows = targets.map((t) => enumerate(t));
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "target,lastWinningValue,chance,rtp\n" + rows.map((r) => [r.target, r.lastWinningValue, r.chance, r.rtp].join(",")).join("\n") + "\n");
const lo = rows.reduce((a, b) => (b.rtp < a.rtp ? b : a));
const hi = rows.reduce((a, b) => (b.rtp > a.rtp ? b : a));
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ targets: rows.length, minRtp: lo, maxRtp: hi, examples: [1.01, 2, 10, 100, 1000, 100000].map((t) => rows.find((r) => r.target === t)) }, null, 2) + "\n");
console.log(`enumeration       ${rows.length} targets, RTP ${(lo.rtp * 100).toFixed(4)}% to ${(hi.rtp * 100).toFixed(4)}% before the rakeback`);
