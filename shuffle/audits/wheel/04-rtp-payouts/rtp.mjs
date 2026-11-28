// Computes the exact RTP of every setting of Shuffle Wheel and writes it next to this script. Run: node shuffle/audits/wheel/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { MULTIPLIERS, SEGMENTS, enumerate, inputsPerSegment } from "../../../provably-fair/wheel.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
let failures = 0;

// Exact chance and RTP of every configuration, counted over all 2^32 inputs. The payout file must state the same
// tables as the code.
const { configurations, tables } = read("payouts.json");
if (JSON.stringify(tables) !== JSON.stringify(MULTIPLIERS)) {
  failures += 1;
  console.log("FAIL  payouts.json tables differ from wheel.mjs");
}
const counts = Object.fromEntries(SEGMENTS.map((s) => [s, inputsPerSegment(s)]));
const inputs = counts[SEGMENTS[0]].reduce((a, b) => a + b, 0);
const exact = configurations.map((c) => enumerate(c, counts[c.segments]));
const spread = {};
for (const s of SEGMENTS) {
  spread[s] = {};
  for (const n of counts[s]) spread[s][n] = (spread[s][n] ?? 0) + 1;
}
const rtps = exact.map((e) => e.rtp);
writeFileSync(
  new URL("rtp-by-config.csv", import.meta.url),
  "segments,risk,winningSegments,winningInputs,chance,maxMultiplier,rtp\n" +
    exact.map((e) => [e.segments, e.risk, e.winningSegments, e.winningInputs, e.chance, e.maxMultiplier, e.rtp].join(",")).join("\n") +
    "\n",
);
writeFileSync(
  new URL("enumeration.json", import.meta.url),
  JSON.stringify({ configurations: exact.length, inputs, segmentsByInputCount: spread, minRtp: Math.min(...rtps), maxRtp: Math.max(...rtps) }, null, 2) + "\n",
);
console.log(`enumeration       2^32 inputs, ${exact.length} configurations, RTP ${(Math.min(...rtps) * 100).toFixed(4)}% to ${(Math.max(...rtps) * 100).toFixed(4)}%`);

process.exit(failures ? 1 : 0);
