// Stake Drill, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/drill/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { enumerate } from "../../../provably-fair/drill.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));

// Exact chance and RTP of every configuration, counted over all 2^32 floats.
const { configurations } = read("payouts.json");
const exact = configurations.map(enumerate);
const rtps = exact.map((e) => e.rtp);
writeFileSync(
  `${here}rtp-by-config.csv`,
  "target,winningInputs,chance,statedChance,rtp\n" + exact.map((e) => [e.target, e.winningInputs, e.chance, e.statedChance, e.rtp].join(",")).join("\n") + "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify(
    { inputsPerFloat: 2 ** 32, configurations: exact.length, minRtp: Math.min(...rtps), maxRtp: Math.max(...rtps), lowest: exact.filter((e) => e.rtp === Math.min(...rtps)).map((e) => e.target), highest: exact.filter((e) => e.rtp === Math.max(...rtps)).map((e) => e.target) },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       2^32 inputs, ${exact.length} targets, RTP ${(Math.min(...rtps) * 100).toFixed(4)}% to ${(Math.max(...rtps) * 100).toFixed(4)}%`);
// Every target the game takes, 1.01× to 2,000,000× in steps of 0.01.
let lowestAll = { rtp: 1 };
for (let t = 101; t <= 200_000_000; t++) { const e = enumerate({ target: t / 100 }); if (e.rtp < lowestAll.rtp) lowestAll = e; }
const enumFile = `${here}enumeration.json`;
writeFileSync(enumFile, JSON.stringify({ ...JSON.parse(readFileSync(enumFile, "utf8")), allTargets: { targets: 199_999_900, minRtp: lowestAll.rtp, lowest: lowestAll.target } }, null, 2) + "\n");
console.log(`all targets       199,999,900 targets, lowest RTP ${(lowestAll.rtp * 100).toFixed(4)}% at ${lowestAll.target}x`);

