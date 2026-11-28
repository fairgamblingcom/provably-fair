// Proves the exact RTP of all 19,598 Dice settings (0.02 % to 98 % win chance, both directions) and writes enumeration.json. Run: node duel/audits/dice/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { OUTCOMES, rtp } from "../../../provably-fair/dice.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));

// Every setting the game takes: a win chance from 0.02 % to 98 % in steps of 0.01, both directions.
const all = [];
for (let h = 2; h <= 9800; h++) {
  all.push({ direction: "under", target: h / 100 }, { direction: "over", target: (10000 - h) / 100 });
}
const rtps = all.map(rtp);
writeFileSync(
  `${audit}04-rtp-payouts/enumeration.json`,
  JSON.stringify({ outcomes: OUTCOMES, settings: all.length, minRtp: Math.min(...rtps), maxRtp: Math.max(...rtps), note: "every roll has the same chance; the RTP is 0.999 before the Zero Edge rakeback" }, null, 2) + "\n",
);
console.log(`enumeration       ${all.length} settings, RTP ${(Math.min(...rtps) * 100).toFixed(6)}% to ${(Math.max(...rtps) * 100).toFixed(6)}%`);
