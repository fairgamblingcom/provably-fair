// Computes the exact RTP of every setting of Shuffle Baccarat and writes it next to this script. Run: node shuffle/audits/baccarat/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { inputsPerIndex } from "../../../provably-fair/core.mjs";
import { BETS, enumerate } from "../../../provably-fair/baccarat.mjs";

// Exact chance of the three outcomes and exact RTP of the nine bets, for an unlimited deck with even draws.
const exact = enumerate();
const perCard = inputsPerIndex(52).map(Number);
writeFileSync(new URL("rtp-by-config.csv", import.meta.url), "bet,rtp\n" + BETS.map((b) => `${b},${exact.rtp[b]}`).join("\n") + "\n");
writeFileSync(new URL("enumeration.json", import.meta.url), JSON.stringify({ outcomes: exact.outcomes, rtp: exact.rtp, minRtp: Math.min(...Object.values(exact.rtp)), maxRtp: Math.max(...Object.values(exact.rtp)), inputsPerCard: { min: Math.min(...perCard), max: Math.max(...perCard) } }, null, 2) + "\n");
console.log(`enumeration       9 bets, RTP ${(Math.min(...Object.values(exact.rtp)) * 100).toFixed(4)}% to ${(Math.max(...Object.values(exact.rtp)) * 100).toFixed(4)}%`);
