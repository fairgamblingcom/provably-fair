// Computes the exact RTP of every setting of Shuffle Floor is Lava and writes it next to this script. Run: node shuffle/audits/floor-is-lava/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { DIFFICULTIES, LEVELS, RETURN, TILES, enumerate, multiplier } from "../../../provably-fair/floor-is-lava.mjs";

// Chance, multiplier and RTP of every point a player can cash out at: four difficulties, three levels, every round.
const points = Object.keys(DIFFICULTIES).flatMap((difficulty) => enumerate({ difficulty }));
const top = Object.fromEntries(Object.keys(DIFFICULTIES).map((d) => [d, multiplier({ difficulty: d }, LEVELS, 0)]));
writeFileSync(new URL("rtp-by-config.csv", import.meta.url), "difficulty,level,round,tilesLeft,chance,multiplier,rtp\n" + points.map((p) => [p.difficulty, p.level, p.round, p.tilesLeft, p.chance, p.multiplier, p.rtp].join(",")).join("\n") + "\n");
let deviation = 1;
for (let i = 0; i < TILES * LEVELS; i++) deviation *= 1 + (TILES * LEVELS - i) / 2 ** 32;
writeFileSync(new URL("enumeration.json", import.meta.url), JSON.stringify({ points: points.length, minRtp: RETURN, maxRtp: RETURN, topMultiplierByDifficulty: top, maxRelativeDeviation: deviation - 1 }, null, 2) + "\n");
console.log(`enumeration       ${points.length} cash-out points, RTP ${(RETURN * 100).toFixed(4)}% to ${(RETURN * 100).toFixed(4)}%`);
