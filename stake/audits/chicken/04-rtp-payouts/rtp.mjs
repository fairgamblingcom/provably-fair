// Stake Chicken, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/chicken/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DIFFICULTIES, enumerate, maxSteps } from "../../../provably-fair/chicken.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Exact chance and RTP of cashing out after every possible number of steps, for all four difficulties.
const exact = Object.keys(DIFFICULTIES).flatMap((difficulty) => Array.from({ length: maxSteps({ difficulty }) }, (_, i) => enumerate({ difficulty }, i + 1)));
const minRtp = Math.min(...exact.map((e) => e.minRtp));
const maxRtp = Math.max(...exact.map((e) => e.maxRtp));
writeFileSync(
  `${here}rtp-by-config.csv`,
  "difficulty,steps,multiplier,shown,statedChance,minChance,maxChance,minRtp,maxRtp\n" +
    exact.map((e) => [e.difficulty, e.steps, e.multiplier, e.shown, e.statedChance, e.minChance, e.maxChance, e.minRtp, e.maxRtp].join(",")).join("\n") +
    "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify({ settings: exact.length, inputsPerFloat: 2 ** 32, minMultiplier: Math.min(...exact.map((e) => e.multiplier)), maxMultiplier: Math.max(...exact.map((e) => e.multiplier)), minRtp, maxRtp }, null, 2) + "\n",
);
console.log(`enumeration       ${exact.length} settings, RTP ${(minRtp * 100).toFixed(6)}% to ${(maxRtp * 100).toFixed(6)}%`);

