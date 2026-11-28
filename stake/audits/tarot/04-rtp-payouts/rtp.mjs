// Stake Tarot, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/tarot/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DIFFICULTIES, enumerate } from "../../../provably-fair/tarot.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

const exact = DIFFICULTIES.map((difficulty) => enumerate({ difficulty }));

// Exact chance of every final multiplier and exact RTP of every difficulty.
const minRtp = Math.min(...exact.map((e) => e.rtp));
const maxRtp = Math.max(...exact.map((e) => e.rtp));
writeFileSync(
  `${here}rtp-by-config.csv`,
  "difficulty,finalMultiplier,chance,rtpOfDifficulty\n" + exact.flatMap((e) => e.finals.map((f) => [e.difficulty, f.multiplier, f.chance, e.rtp].join(","))).join("\n") + "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify(
    { difficulties: exact.length, inputsPerFloat: 2 ** 32, minRtp, maxRtp, byDifficulty: Object.fromEntries(exact.map((e) => [e.difficulty, { rtp: e.rtp, maxMultiplier: e.maxMultiplier, chanceOfMaxMultiplier: e.finals[0].chance, chanceOfZero: e.finals.at(-1).chance, chanceAboveOne: e.finals.filter((f) => f.multiplier > 1).reduce((sum, f) => sum + f.chance, 0), finalMultipliers: e.finals.length }])) },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       ${exact.length} difficulties, RTP ${(minRtp * 100).toFixed(6)}% to ${(maxRtp * 100).toFixed(6)}%`);

