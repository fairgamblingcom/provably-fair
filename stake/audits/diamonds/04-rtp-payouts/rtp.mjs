// Stake Diamonds, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/diamonds/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { enumerate } from "../../../provably-fair/diamonds.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

const exact = enumerate();

// Exact chance of every payout row and exact RTP.
writeFileSync(
  `${here}rtp-by-config.csv`,
  "hand,multiplier,hands,statedChance,chance\n" + exact.rows.map((r) => [r.name, r.multiplier, r.hands, r.statedChance, r.chance].join(",")).join("\n") + "\n",
);
writeFileSync(`${here}enumeration.json`, JSON.stringify({ inputsPerFloat: 2 ** 32, ...exact }, null, 2) + "\n");
console.log(`enumeration       ${exact.hands.toLocaleString("en-US")} hands, RTP ${(exact.rtp * 100).toFixed(6)}%`);

