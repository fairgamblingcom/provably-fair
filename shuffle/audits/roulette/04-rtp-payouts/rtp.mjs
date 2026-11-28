// Computes the exact RTP of every setting of Shuffle Roulette and writes it next to this script. Run: node shuffle/audits/roulette/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { PAYOUT, POCKETS, RED, enumerate, inputsPerPocket, layout } from "../../../provably-fair/roulette.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
let failures = 0;

// Exact chance and RTP of every bet of the layout, counted over all 2^32 inputs. The payout file must state the
// same bets, multipliers and red pockets as the code.
const payouts = read("payouts.json");
const { configurations } = payouts;
const tableChecks = [
  ["configurations", JSON.stringify(configurations), JSON.stringify(layout())],
  ["bet types", JSON.stringify(payouts.betTypes.map((t) => [t.type, t.multiplier])), JSON.stringify(Object.entries(PAYOUT))],
  ["red pockets", JSON.stringify(payouts.red), JSON.stringify(RED)],
];
for (const [what, got, want] of tableChecks) {
  if (got !== want) {
    failures += 1;
    console.log(`FAIL  payouts.json ${what} differ from roulette.mjs`);
  }
}
const counts = inputsPerPocket();
const exact = configurations.map((c) => enumerate(c, counts));
const inputs = counts.reduce((a, b) => a + b, 0);
const spread = {};
for (const n of counts) spread[n] = (spread[n] ?? 0) + 1;
const rtps = exact.map((e) => e.rtp);
writeFileSync(
  new URL("rtp-by-config.csv", import.meta.url),
  "bet,type,winningPockets,winningInputs,chance,multiplier,rtp\n" +
    exact.map((e) => [e.id, e.type, e.winningPockets, e.winningInputs, e.chance, e.multiplier, e.rtp].join(",")).join("\n") +
    "\n",
);
writeFileSync(
  new URL("enumeration.json", import.meta.url),
  JSON.stringify(
    {
      pockets: POCKETS,
      inputs,
      pocketsByInputCount: spread,
      pocketsWithOneInputMore: counts.flatMap((n, pocket) => (n === Math.max(...counts) ? [pocket] : [])),
      bets: exact.length,
      minRtp: Math.min(...rtps),
      maxRtp: Math.max(...rtps),
    },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       2^32 inputs, ${POCKETS} pockets, RTP ${(Math.min(...rtps) * 100).toFixed(4)}% to ${(Math.max(...rtps) * 100).toFixed(4)}%`);

process.exit(failures ? 1 : 0);
