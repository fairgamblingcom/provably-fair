// Stake Packs, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/packs/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CARDS_PER_PACK, enumerate } from "../../../provably-fair/packs.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Exact chance of every multiplier and exact RTP, counted over all 2^32 floats.
const exact = enumerate();
writeFileSync(
  `${here}rtp-by-config.csv`,
  "multiplier,cards,statedChance,inputs,chance\n" + exact.multipliers.map((m) => [m.multiplier, m.cards, m.statedChance, m.inputs, m.chance].join(",")).join("\n") + "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify({ inputsPerFloat: 2 ** 32, cards: exact.cards, cardsPerPack: CARDS_PER_PACK, expectedPerCard: exact.expectedPerCard, rtp: exact.rtp, maxMultiplier: exact.maxMultiplier, inputsOfRarestCard: exact.multipliers.at(-1).inputs, chanceOfMultiplierOneOrMorePerCard: exact.multipliers.filter((m) => m.multiplier >= 1).reduce((sum, m) => sum + m.chance, 0) }, null, 2) + "\n",
);
console.log(`enumeration       2^32 inputs, ${exact.cards} cards, RTP ${(exact.rtp * 100).toFixed(4)}%`);

