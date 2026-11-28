// Stake Limbo, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/limbo/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { INPUTS, documentedRawOf, enumerate, result } from "../../../provably-fair/limbo.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));

// Exact chance and RTP over all 2^32 inputs, for the listed targets and for every target from 1.01 to 1,000,000.
const { configurations } = read("payouts.json");
const exact = configurations.map(enumerate);
writeFileSync(
  `${here}rtp-by-config.csv`,
  "target,winningInputs,chance,statedChance,rtp,rtpByTheDocumentedFormula\n" +
    exact
      .map((e) => {
        // The documented formula 0.99 / float wins for k <= 0.99 × 2^32 / target, including k = 0.
        const documented = Math.floor((99 * INPUTS) / Math.round(e.target * 100)) + 1;
        return [e.target, e.winningInputs, e.chance, e.statedChance, e.rtp, (documented / INPUTS) * e.target].join(",");
      })
      .join("\n") +
    "\n",
);
let lowest = { rtp: 1 }, highest = { rtp: 0 };
for (let t = 101; t <= 100_000_000; t++) {
  const e = enumerate({ target: t / 100 });
  if (e.rtp < lowest.rtp) lowest = e;
  if (e.rtp > highest.rtp) highest = e;
}
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify({ inputs: INPUTS, targets: 99_999_900, minRtp: lowest.rtp, lowest: lowest.target, maxRtp: highest.rtp, highest: highest.target, listed: exact }, null, 2) + "\n",
);
console.log(`enumeration       2^32 inputs, 99,999,900 targets, RTP ${(lowest.rtp * 100).toFixed(4)}% (at ${lowest.target}x) to ${(highest.rtp * 100).toFixed(4)}%`);
const k = result("fairgambling", "limbotest", 105972125).k;
console.log(`documentation     for k = ${k} the documented formula gives ${documentedRawOf(k).toFixed(2)}, the game ${result("fairgambling", "limbotest", 105972125).shown}`);

