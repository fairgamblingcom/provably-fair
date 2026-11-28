// Proves the exact RTP of every Mines plan (1 to 24 mines, every number of picks) and writes rtp-by-config.csv and enumeration.json. Run: node duel/audits/mines/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FIELD, chance, multiplier } from "../../../provably-fair/mines.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));

// chance(m, k) = C(25 - m, k) / C(25, k) to pick k safe tiles; the multiplier is 0.999 / chance, so RTP = chance × multiplier.
const plans = [];
for (let m = 1; m < FIELD; m++) for (let k = 1; k <= FIELD - m; k++) plans.push({ mines: m, picks: k, multiplier: multiplier(m, k), rtp: chance(m, k) * multiplier(m, k) });
const rtps = plans.map((p) => p.rtp);
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "mines,picks,multiplier,rtp\n" + plans.map((p) => [p.mines, p.picks, p.multiplier, p.rtp].join(",")).join("\n") + "\n");
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ plans: plans.length, minRtp: Math.min(...rtps), maxRtp: Math.max(...rtps) }, null, 2) + "\n");
console.log(`enumeration       ${plans.length} plans, RTP ${(Math.min(...rtps) * 100).toFixed(6)}% to ${(Math.max(...rtps) * 100).toFixed(6)}% before the rakeback`);
