// Stake Plinko, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/plinko/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RISKS, ROWS, enumerate } from "../../../provably-fair/plinko.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Exact chance of every bin and exact RTP of all 36 settings.
const exact = RISKS.flatMap((risk) => ROWS.map((rows) => enumerate({ risk, rows })));
const minRtp = Math.min(...exact.map((e) => e.rtp));
const maxRtp = Math.max(...exact.map((e) => e.rtp));
writeFileSync(
  `${here}rtp-by-config.csv`,
  "risk,rows,paths,minMultiplier,maxMultiplier,chanceOfMaxMultiplier,rtp\n" +
    exact.map((e) => [e.risk, e.rows, e.paths, e.minMultiplier, e.maxMultiplier, e.bins.filter((b) => b.multiplier === e.maxMultiplier).reduce((sum, b) => sum + b.chance, 0), e.rtp].join(",")).join("\n") +
    "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify(
    {
      settings: exact.length,
      inputsPerFloat: 2 ** 32,
      inputsPerDirection: 2 ** 31,
      minRtp,
      maxRtp,
      lowest: exact.filter((e) => e.rtp === minRtp).map((e) => `${e.risk} ${e.rows}`),
      highest: exact.filter((e) => e.rtp === maxRtp).map((e) => `${e.risk} ${e.rows}`),
      maxMultiplier: Math.max(...exact.map((e) => e.maxMultiplier)),
      minMultiplier: Math.min(...exact.map((e) => e.minMultiplier)),
    },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       ${exact.length} settings, RTP ${(minRtp * 100).toFixed(4)}% to ${(maxRtp * 100).toFixed(4)}%`);

