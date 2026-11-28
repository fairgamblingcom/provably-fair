// Stake Roulette, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/roulette/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FIELDS, POCKETS, enumerate, inputsPerIndex } from "../../../provably-fair/roulette.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Exact chance and RTP of every field of the board, over all 2^32 floats.
const exact = Object.keys(FIELDS).map(enumerate);
const minRtp = Math.min(...exact.map((e) => e.rtp));
const maxRtp = Math.max(...exact.map((e) => e.rtp));
writeFileSync(`${here}rtp-by-config.csv`, "field,pockets,pays,statedChance,chance,rtp\n" + exact.map((e) => [e.field, e.pockets, e.pays, e.statedChance, e.chance, e.rtp].join(",")).join("\n") + "\n");
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify({ fields: exact.length, inputsPerFloat: 2 ** 32, inputsPerPocket: Object.fromEntries([...new Set(inputsPerIndex(POCKETS))].map((n) => [n, inputsPerIndex(POCKETS).filter((c) => c === n).length])), minRtp, maxRtp }, null, 2) + "\n",
);
console.log(`enumeration       ${exact.length} fields, RTP ${(minRtp * 100).toFixed(6)}% to ${(maxRtp * 100).toFixed(6)}%`);

