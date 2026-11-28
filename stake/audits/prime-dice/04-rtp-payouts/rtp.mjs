// Stake Prime Dice, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/prime-dice/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { OUTCOMES, enumerate, inputsPerRoll } from "../../../provably-fair/prime-dice.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));

// Exact chance and RTP of every configuration, counted over all 2^32 inputs.
const { configurations } = read("payouts.json");
const counts = inputsPerRoll();
const exact = configurations.map((c) => enumerate(c, counts));
const inputs = counts.reduce((a, b) => a + b, 0);
const spread = {};
for (const n of counts) spread[n] = (spread[n] ?? 0) + 1;
const rtps = exact.map((e) => e.rtp);
writeFileSync(
  `${here}rtp-by-config.csv`,
  "mode,targets,winningRolls,winningInputs,chance,statedChance,multiplier,rtp\n" +
    exact.map((e) => [e.mode, e.targets.join(" "), e.winningRolls, e.winningInputs, e.chance, e.statedChance, e.multiplier, e.rtp].join(",")).join("\n") +
    "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify({ rolls: OUTCOMES, inputs, rollsByInputCount: spread, configurations: exact.length, minRtp: Math.min(...rtps), maxRtp: Math.max(...rtps) }, null, 2) + "\n",
);
console.log(`enumeration       2^32 inputs, ${OUTCOMES} rolls, RTP ${(Math.min(...rtps) * 100).toFixed(4)}% to ${(Math.max(...rtps) * 100).toFixed(4)}%`);

