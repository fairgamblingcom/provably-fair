// Stake Baccarat, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/baccarat/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DRAWS, PAYS, enumerate } from "../../../provably-fair/baccarat.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Exact chance of the three results and exact RTP of the three fields, over all six floats.
const exact = enumerate();
writeFileSync(
  `${here}rtp-by-config.csv`,
  "field,pays,chanceToWin,chanceOfTie,rtp\n" + Object.keys(PAYS).map((field) => [field, PAYS[field], exact.chance[field], exact.chance.tie, exact.rtp[field]].join(",")).join("\n") + "\n",
);
writeFileSync(`${here}enumeration.json`, JSON.stringify({ inputsPerFloat: 2 ** 32, cardsPerRound: DRAWS, ...exact }, null, 2) + "\n");
console.log(`enumeration       3 fields, RTP ${(exact.rtp.tie * 100).toFixed(4)}% to ${(exact.rtp.banker * 100).toFixed(4)}%`);

