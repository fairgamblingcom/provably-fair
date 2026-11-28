// Stake Rock Paper Scissors, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/rock-paper-scissors/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { HANDS, enumerate, inputsPerIndex } from "../../../provably-fair/rock-paper-scissors.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const MAX_WINS = 15;

// Exact chance and RTP of cashing out after 1 to 15 wins.
const exact = Array.from({ length: MAX_WINS }, (_, i) => enumerate(i + 1));
const minRtp = Math.min(...exact.map((e) => e.minRtp));
const maxRtp = Math.max(...exact.map((e) => e.maxRtp));
writeFileSync(`${here}rtp-by-config.csv`, "wins,multiplier,statedChance,minChance,maxChance,minRtp,maxRtp\n" + exact.map((e) => [e.wins, e.multiplier, e.statedChance, e.minChance, e.maxChance, e.minRtp, e.maxRtp].join(",")).join("\n") + "\n");
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify({ settings: exact.length, inputsPerFloat: 2 ** 32, inputsPerHand: Object.fromEntries(HANDS.map((hand, i) => [hand, Number(inputsPerIndex(3)[i])])), minRtp, maxRtp, maxMultiplier: exact.at(-1).multiplier }, null, 2) + "\n",
);
console.log(`enumeration       ${exact.length} lengths of a game, RTP ${(minRtp * 100).toFixed(6)}% to ${(maxRtp * 100).toFixed(6)}%`);

