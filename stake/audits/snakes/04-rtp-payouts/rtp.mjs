// Stake Snakes, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/snakes/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DIFFICULTIES, ROLLS, SIDES, enumerate, inputsPerIndex } from "../../../provably-fair/snakes.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Exact chance and exact RTP of every plan: one of five difficulties, cash out after 1 to 5 rolls.
const plans = DIFFICULTIES.flatMap((difficulty) => Array.from({ length: ROLLS }, (_, i) => ({ difficulty, rolls: i + 1 })));
const exact = plans.map(enumerate);
const minRtp = Math.min(...exact.map((e) => e.rtp));
const maxRtp = Math.max(...exact.map((e) => e.rtp));
writeFileSync(
  `${here}rtp-by-config.csv`,
  "difficulty,rolls,snakeTiles,chanceToCashOut,maxMultiplier,rtpFirstRoll,rtpLaterRoll,rtp\n" +
    exact.map((e) => [e.difficulty, e.rolls, e.snakes, e.chance, e.maxMultiplier, e.rtpFirstRoll, e.rtpLaterRoll, e.rtp].join(",")).join("\n") +
    "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify(
    {
      plans: exact.length,
      inputsPerFloat: 2 ** 32,
      inputsPerFace: inputsPerIndex(SIDES).map(Number),
      minRtp,
      maxRtp,
      lowest: exact.filter((e) => e.rtp === minRtp).map((e) => `${e.difficulty} ${e.rolls}`),
      highest: exact.filter((e) => e.rtp === maxRtp).map((e) => `${e.difficulty} ${e.rolls}`),
      rtpFirstRoll: Object.fromEntries(DIFFICULTIES.map((d) => [d, enumerate({ difficulty: d, rolls: 1 }).rtpFirstRoll])),
      rtpLaterRoll: Object.fromEntries(DIFFICULTIES.map((d) => [d, enumerate({ difficulty: d, rolls: 1 }).rtpLaterRoll])),
      maxMultiplier: Math.max(...exact.map((e) => e.maxMultiplier)),
    },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       ${exact.length} plans, RTP ${(minRtp * 100).toFixed(4)}% to ${(maxRtp * 100).toFixed(4)}%`);

