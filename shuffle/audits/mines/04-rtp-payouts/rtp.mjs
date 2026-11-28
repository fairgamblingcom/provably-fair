// Computes the exact RTP of every setting of Shuffle Mines and writes it next to this script. Run: node shuffle/audits/mines/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { TILES, enumerate, maxRelativeDeviation } from "../../../provably-fair/mines.mjs";

// Chance, multiplier and RTP of every plan: 1 to 24 mines, cash out after 1 to 25 − mines safe tiles. The chances
// are those of perfectly even draws. The true chances lie within maxRelativeDeviation of them.
const plans = [];
for (let mines = 1; mines < TILES; mines++) for (let gems = 1; gems <= TILES - mines; gems++) plans.push(enumerate({ mines, gems }));
const rtps = plans.map((p) => p.rtp);
const top = plans.reduce((a, b) => (b.multiplier > a.multiplier ? b : a));
writeFileSync(new URL("rtp-by-config.csv", import.meta.url), "mines,safeTiles,chance,multiplier,rtp\n" + plans.map((p) => [p.mines, p.gems, p.chance, p.multiplier, p.rtp].join(",")).join("\n") + "\n");
writeFileSync(
  new URL("enumeration.json", import.meta.url),
  JSON.stringify(
    { plans: plans.length, minRtp: Math.min(...rtps), maxRtp: Math.max(...rtps), maxMultiplier: top.multiplier, maxMultiplierAt: plans.filter((p) => p.multiplier === top.multiplier).map((p) => ({ mines: p.mines, safeTiles: p.gems })), maxRelativeDeviation: maxRelativeDeviation(TILES - 1) },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       ${plans.length} plans, RTP ${(Math.min(...rtps) * 100).toFixed(4)}% to ${(Math.max(...rtps) * 100).toFixed(4)}%`);
