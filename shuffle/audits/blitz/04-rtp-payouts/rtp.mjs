// Computes the exact RTP of every setting of Shuffle Blitz and writes it next to this script. Run: node shuffle/audits/blitz/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { inputsPerIndex } from "../../../provably-fair/core.mjs";
import { MAX_CARDS, MIN_CARDS, RETURN, enumerate } from "../../../provably-fair/blitz.mjs";

// Chance, multiplier and RTP of every setting. With even draws the chance that n cards are all different is
// 52 × 51 × … × (52 − n + 1) / 52^n, and the multiplier is 0.98 divided by it.
const settings = Array.from({ length: MAX_CARDS - MIN_CARDS + 1 }, (_, i) => enumerate({ cards: MIN_CARDS + i }));
const perCard = inputsPerIndex(52).map(Number);
writeFileSync(new URL("rtp-by-config.csv", import.meta.url), "cards,chance,multiplier,rtp\n" + settings.map((s) => [s.cards, s.chance, s.multiplier, s.rtp].join(",")).join("\n") + "\n");
writeFileSync(new URL("enumeration.json", import.meta.url), JSON.stringify({ settings: settings.length, minRtp: RETURN, maxRtp: RETURN, maxMultiplier: settings.at(-1).multiplier, chanceOfMaxMultiplier: settings.at(-1).chance, inputsPerCard: { min: Math.min(...perCard), max: Math.max(...perCard) } }, null, 2) + "\n");
console.log(`enumeration       ${settings.length} settings, RTP ${(RETURN * 100).toFixed(4)}% to ${(RETURN * 100).toFixed(4)}%`);
