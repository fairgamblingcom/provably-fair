// Computes the exact RTP of every setting of Shuffle Tower and writes it next to this script. Run: node shuffle/audits/tower/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { DIFFICULTIES, RETURN, ROWS, enumerate, multiplier } from "../../../provably-fair/tower.mjs";

// Chance, multiplier and RTP of every plan: five difficulties, cash out after 1 to 9 rows. The chances are those
// of perfectly even draws.
const plans = Object.keys(DIFFICULTIES).flatMap((difficulty) => Array.from({ length: ROWS }, (_, i) => enumerate({ difficulty, rows: i + 1 })));
const top = plans.reduce((a, b) => (b.multiplier > a.multiplier ? b : a));
writeFileSync(new URL("rtp-by-config.csv", import.meta.url), "difficulty,rows,chance,multiplier,rtp\n" + plans.map((p) => [p.difficulty, p.rows, p.chance, p.multiplier, p.rtp].join(",")).join("\n") + "\n");
// With n tiles left a position comes from floor(2^32 / n) floats or one more.
let deviation = 1;
for (let i = 0; i < ROWS * 3; i++) deviation *= 1 + 4 / 2 ** 32;
writeFileSync(
  new URL("enumeration.json", import.meta.url),
  JSON.stringify({ plans: plans.length, minRtp: RETURN, maxRtp: RETURN, maxMultiplier: top.multiplier, maxMultiplierAt: { difficulty: top.difficulty, rows: top.rows }, topMultiplierByDifficulty: Object.fromEntries(Object.keys(DIFFICULTIES).map((d) => [d, multiplier({ difficulty: d }, ROWS)])), maxRelativeDeviation: deviation - 1 }, null, 2) + "\n",
);
console.log(`enumeration       ${plans.length} plans, RTP ${(RETURN * 100).toFixed(4)}% to ${(RETURN * 100).toFixed(4)}%`);
