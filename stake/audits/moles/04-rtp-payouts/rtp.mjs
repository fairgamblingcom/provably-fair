// Stake Moles, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/moles/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MOLES, enumerate, roundsOf } from "../../../provably-fair/moles.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Exact chance and RTP of every plan: 1 to 6 moles, cash out after 1 round up to the last one.
const plans = MOLES.flatMap((moles) => Array.from({ length: roundsOf(moles) }, (_, i) => ({ moles, rounds: i + 1 })));
const exact = plans.map(enumerate);
const minRtp = Math.min(...exact.map((e) => e.minRtp));
const maxRtp = Math.max(...exact.map((e) => e.maxRtp));
writeFileSync(
  `${here}rtp-by-config.csv`,
  "moles,rounds,multiplier,shownMultiplier,statedChance,minChance,maxChance,minRtp,maxRtp\n" +
    exact.map((e) => [e.moles, e.rounds, e.multiplier, e.shownMultiplier, e.statedChance, e.minChance, e.maxChance, e.minRtp, e.maxRtp].join(",")).join("\n") +
    "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify({ plans: exact.length, inputsPerFloat: 2 ** 32, minRtp, maxRtp, maxMultiplier: Math.max(...exact.map((e) => e.multiplier)), chanceOfMaxMultiplier: exact.find((e) => e.moles === 1 && e.rounds === 8).minChance }, null, 2) + "\n",
);
console.log(`enumeration       ${exact.length} plans, RTP ${(minRtp * 100).toFixed(6)}% to ${(maxRtp * 100).toFixed(6)}%`);

