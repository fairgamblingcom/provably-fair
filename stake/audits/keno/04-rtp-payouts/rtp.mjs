// Stake Keno, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/keno/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DRAWS, MAX_RELATIVE_DEVIATION, RISKS, SQUARES, enumerate, inputsPerIndex } from "../../../provably-fair/keno.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Every risk with 1 to 10 picks.
const settings = RISKS.flatMap((risk) => Array.from({ length: DRAWS }, (_, i) => ({ risk, picks: i + 1 })));

// Chance of every number of hits and RTP of all 40 settings. The chances are those of perfectly even draws. The
// true values lie within MAX_RELATIVE_DEVIATION of them for every choice of numbers.
const exact = settings.map(enumerate);
const minRtp = Math.min(...exact.map((e) => e.minRtp));
const maxRtp = Math.max(...exact.map((e) => e.maxRtp));
writeFileSync(
  `${here}rtp-by-config.csv`,
  "risk,picks,maxMultiplier,chanceOfMaxMultiplier,rtp,minRtp,maxRtp\n" +
    exact.map((e) => [e.risk, e.picks, e.maxMultiplier, e.byHits.filter((b) => b.multiplier === e.maxMultiplier).reduce((sum, b) => sum + b.chance, 0), e.rtp, e.minRtp, e.maxRtp].join(",")).join("\n") +
    "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify(
    {
      settings: exact.length,
      inputsPerFloat: 2 ** 32,
      inputsPerIndexFirstDraw: Object.fromEntries([...new Set(inputsPerIndex(SQUARES))].map((n) => [n, inputsPerIndex(SQUARES).filter((c) => c === n).length])),
      maxRelativeDeviation: MAX_RELATIVE_DEVIATION,
      minRtp,
      maxRtp,
      lowest: exact.filter((e) => e.minRtp === minRtp).map((e) => `${e.risk} ${e.picks}`),
      highest: exact.filter((e) => e.maxRtp === maxRtp).map((e) => `${e.risk} ${e.picks}`),
      maxMultiplier: Math.max(...exact.map((e) => e.maxMultiplier)),
    },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       ${exact.length} settings, RTP ${(minRtp * 100).toFixed(4)}% to ${(maxRtp * 100).toFixed(4)}%`);

