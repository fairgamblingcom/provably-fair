// Computes the exact RTP of every setting of Shuffle Keno and writes it next to this script. Run: node shuffle/audits/keno/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { MAX_RELATIVE_DEVIATION, RISKS, enumerate } from "../../../provably-fair/keno.mjs";

// Chance of every number of hits and RTP of every setting, for perfectly even draws. The true chances lie within
// MAX_RELATIVE_DEVIATION of them.
const settings = RISKS.flatMap((risk) => Array.from({ length: 10 }, (_, i) => ({ risk, picks: i + 1 })));
const exact = settings.map(enumerate);
const rtps = exact.map((e) => e.rtp);
const at = (value) => exact.filter((e) => e.rtp === value).map((e) => `${e.risk} ${e.picks}`);
writeFileSync(new URL("rtp-by-config.csv", import.meta.url), "risk,picks,maxMultiplier,chanceOfMaxMultiplier,chanceOfAnyPayout,rtp\n" + exact.map((e) => [e.risk, e.picks, e.maxMultiplier, e.byHits.at(-1).chance, e.byHits.filter((h) => h.multiplier > 0).reduce((s, h) => s + h.chance, 0), e.rtp].join(",")).join("\n") + "\n");
writeFileSync(
  new URL("enumeration.json", import.meta.url),
  JSON.stringify({ settings: exact.length, maxRelativeDeviation: MAX_RELATIVE_DEVIATION, minRtp: Math.min(...rtps), maxRtp: Math.max(...rtps), lowest: at(Math.min(...rtps)), highest: at(Math.max(...rtps)), meanRtp: rtps.reduce((a, b) => a + b, 0) / rtps.length, byHits: exact }, null, 2) + "\n",
);
console.log(`enumeration       ${exact.length} settings, RTP ${(Math.min(...rtps) * 100).toFixed(4)}% to ${(Math.max(...rtps) * 100).toFixed(4)}%`);
