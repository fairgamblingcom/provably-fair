// Computes the exact RTP of every kind of bet; writes enumeration.json and rtp-by-bet.csv. Usage: node rainbet/audits/roulette/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const { bets } = read("04-rtp-payouts/pay-table.json");

// Exact RTP of every kind of bet: the 37 pockets are equally likely (the draw rejects values above the last whole
// multiple of 37 below 2^32), so a bet that covers k numbers and pays m returns k * m / 37.
const rtp = bets.map((b) => ({ type: b.type, covers: b.covers, multiplier: b.multiplier, rtp: (b.covers * b.multiplier) / 37 }));
writeFileSync(`${audit}04-rtp-payouts/rtp-by-bet.csv`, "type,covers,multiplier,rtp\n" + rtp.map((r) => [r.type, r.covers, r.multiplier, r.rtp].join(",")).join("\n") + "\n");
const all = rtp.map((r) => r.rtp);
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ kindsOfBet: rtp.length, min: Math.min(...all), max: Math.max(...all), exact: "36/37", rejectedPerDraw: (2 ** 32 % 37) / 2 ** 32 }, null, 2) + "\n");
console.log(`enumeration       ${rtp.length} kinds of bet: RTP ${(Math.min(...all) * 100).toFixed(4)}% to ${(Math.max(...all) * 100).toFixed(4)}%`);
