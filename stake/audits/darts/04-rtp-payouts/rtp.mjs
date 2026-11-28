// Stake Darts, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/darts/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DIFFICULTIES, SECTORS, enumerate } from "../../../provably-fair/darts.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

const exact = DIFFICULTIES.map((difficulty) => enumerate({ difficulty }));

// Exact chance of every zone and exact RTP of every difficulty.
const minRtp = Math.min(...exact.map((e) => e.rtp));
const maxRtp = Math.max(...exact.map((e) => e.rtp));
writeFileSync(
  `${here}rtp-by-config.csv`,
  "difficulty,zone,multiplier,chance,rtpOfDifficulty\n" + exact.flatMap((e) => e.zones.map((z) => [e.difficulty, z.zone, z.multiplier, z.chance, e.rtp].join(","))).join("\n") + "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify({ difficulties: exact.length, inputsPerFloat: 2 ** 32, sectors: SECTORS, minRtp, maxRtp, rtp: Object.fromEntries(exact.map((e) => [e.difficulty, e.rtp])), sectorsByColour: Object.fromEntries(exact.map((e) => [e.difficulty, e.sectors])) }, null, 2) + "\n",
);
console.log(`enumeration       ${exact.length} difficulties, RTP ${(minRtp * 100).toFixed(4)}% to ${(maxRtp * 100).toFixed(4)}%`);

