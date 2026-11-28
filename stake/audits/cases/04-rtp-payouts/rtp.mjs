// Stake Cases, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/cases/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DIFFICULTIES, enumerate } from "../../../provably-fair/cases.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Exact chance of every case and exact RTP of every difficulty, counted over all 2^32 floats.
const exact = DIFFICULTIES.map((difficulty) => enumerate({ difficulty }));
const minRtp = Math.min(...exact.map((e) => e.rtp));
const maxRtp = Math.max(...exact.map((e) => e.rtp));
writeFileSync(
  `${here}rtp-by-config.csv`,
  "difficulty,multiplier,statedChance,inputs,chance,rtpOfDifficulty\n" + exact.flatMap((e) => e.cases.map((c) => [e.difficulty, c.multiplier, c.statedChance, c.inputs, c.chance, e.rtp].join(","))).join("\n") + "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify(
    { difficulties: exact.length, inputsPerFloat: 2 ** 32, minRtp, maxRtp, byDifficulty: Object.fromEntries(exact.map((e) => [e.difficulty, { rtp: e.rtp, cases: e.cases.length, maxMultiplier: e.maxMultiplier, inputsOfMaxMultiplier: e.cases.at(-1).inputs, chanceOfMaxMultiplier: e.cases.at(-1).chance, chanceAboveOne: e.cases.filter((c) => c.multiplier > 1).reduce((sum, c) => sum + c.chance, 0) }])) },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       2^32 inputs, ${exact.length} difficulties, RTP ${(minRtp * 100).toFixed(4)}% to ${(maxRtp * 100).toFixed(4)}%`);

