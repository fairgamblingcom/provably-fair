// Stake Dragon Tower, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/dragon-tower/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DIFFICULTIES, LEVELS, enumerate } from "../../../provably-fair/dragon-tower.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Exact chance and RTP of cashing out after 1 to 9 levels, for all five difficulties. Every setting has a lowest
// and a highest value that hold for every choice of tiles.
const settings = Object.keys(DIFFICULTIES).flatMap((difficulty) => Array.from({ length: LEVELS }, (_, i) => ({ difficulty, passed: i + 1 })));
const exact = settings.map((s) => enumerate(s, s.passed));
const minRtp = Math.min(...exact.map((e) => e.minRtp));
const maxRtp = Math.max(...exact.map((e) => e.maxRtp));
writeFileSync(
  `${here}rtp-by-config.csv`,
  "difficulty,levels,multiplier,statedChance,minChance,maxChance,minRtp,maxRtp\n" +
    exact.map((e) => [e.difficulty, e.passed, e.multiplier, e.statedChance, e.minChance, e.maxChance, e.minRtp, e.maxRtp].join(",")).join("\n") +
    "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify(
    {
      settings: exact.length,
      inputsPerFloat: 2 ** 32,
      minRtp,
      maxRtp,
      lowest: exact.filter((e) => e.minRtp === minRtp).map((e) => `${e.difficulty} ${e.passed}`),
      highest: exact.filter((e) => e.maxRtp === maxRtp).map((e) => `${e.difficulty} ${e.passed}`),
      maxMultiplier: Math.max(...exact.map((e) => e.multiplier)),
    },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       ${exact.length} settings, RTP ${(minRtp * 100).toFixed(4)}% to ${(maxRtp * 100).toFixed(4)}%`);

