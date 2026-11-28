// Stake Flip, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/flip/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FLIPS, enumerate } from "../../../provably-fair/flip.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Exact chance and RTP of cashing out after 1 to 20 correct picks. The lowest value belongs to picking heads every
// time, the highest to picking tails every time.
const exact = Array.from({ length: FLIPS }, (_, i) => enumerate(i + 1));
const minRtp = Math.min(...exact.map((e) => e.minRtp));
const maxRtp = Math.max(...exact.map((e) => e.maxRtp));
writeFileSync(
  `${here}rtp-by-config.csv`,
  "picks,multiplier,statedChance,minChance,maxChance,minRtp,maxRtp\n" + exact.map((e) => [e.picks, e.multiplier, e.statedChance, e.minChance, e.maxChance, e.minRtp, e.maxRtp].join(",")).join("\n") + "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify({ settings: exact.length, inputsPerFloat: 2 ** 32, inputsForTails: 2 ** 31 + 1, inputsForHeads: 2 ** 31 - 1, minMultiplier: exact[0].multiplier, maxMultiplier: exact.at(-1).multiplier, minRtp, maxRtp }, null, 2) + "\n",
);
console.log(`enumeration       ${exact.length} lengths of a round, RTP ${(minRtp * 100).toFixed(6)}% to ${(maxRtp * 100).toFixed(6)}%`);

