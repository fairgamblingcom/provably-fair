// Computes the exact RTP of every setting of Shuffle Limbo and writes it next to this script. Run: node shuffle/audits/limbo/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { MAX_TARGET, MIN_TARGET, enumerate, enumerateSince20261126, rawOf, roundDown2, winningInputs } from "../../../provably-fair/limbo.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const INPUTS = 2 ** 32;
let failures = 0;

// Exact chance and RTP, counted over all 2^32 floats. For the listed targets the count of winning floats is also
// checked on the formula itself: the last float that wins gives a result of at least the target, the next one does not.
const { configurations, limits } = read("payouts.json");
if (limits.minTarget !== MIN_TARGET || limits.maxTarget !== MAX_TARGET) {
  failures += 1;
  console.log("FAIL  payouts.json limits differ from limbo.mjs");
}
const exact = configurations.map((c) => {
  const e = enumerate(c);
  const last = roundDown2(rawOf(e.winningInputs - 1));
  const next = roundDown2(rawOf(e.winningInputs));
  if (!(last >= c.target && next < c.target)) {
    failures += 1;
    console.log(`FAIL  target ${c.target}: float ${e.winningInputs - 1} gives ${last}, float ${e.winningInputs} gives ${next}`);
  }
  // If a result equal to the target lost, the bet would need a result of at least the target plus 0.01.
  return { ...e, rtpIfEqualLoses: (winningInputs({ target: (Math.round(c.target * 100) + 1) / 100 }) / INPUTS) * c.target };
});
writeFileSync(
  new URL("rtp-by-config.csv", import.meta.url),
  "target,winningInputs,chance,statedChance,rtp,rtpIfEqualLoses\n" + exact.map((e) => [e.target, e.winningInputs, e.chance, e.statedChance, e.rtp, e.rtpIfEqualLoses].join(",")).join("\n") + "\n",
);
// Every target the game takes: 1.01 to 1,000,000.00 in steps of 0.01.
const first = Math.round(MIN_TARGET * 100);
const last = Math.round(MAX_TARGET * 100);
let lowest = { rtp: 2 };
let highest = { rtp: 0 };
let sum = 0;
const firstBelow = { 0.9899: null, 0.989: null, 0.98: null, 0.95: null };
for (let t = first; t <= last; t++) {
  const rtp = ((Math.floor((99 * INPUTS) / t) - 255) / INPUTS) * (t / 100);
  sum += rtp;
  if (rtp < lowest.rtp) lowest = { target: t / 100, rtp };
  if (rtp > highest.rtp) highest = { target: t / 100, rtp };
  for (const level of Object.keys(firstBelow)) if (firstBelow[level] === null && rtp < Number(level)) firstBelow[level] = t / 100;
}
// How many floats give each result: the results below 1 and the highest result.
const below = { "0.98": INPUTS - winningInputs({ target: 0.99 }), "0.99": winningInputs({ target: 0.99 }) - winningInputs({ target: 1 }) };
writeFileSync(
  new URL("enumeration.json", import.meta.url),
  JSON.stringify(
    {
      inputs: INPUTS,
      targets: last - first + 1,
      minRtp: lowest.rtp,
      maxRtp: highest.rtp,
      lowest,
      highest,
      meanRtp: sum / (last - first + 1),
      firstTargetWithRtpBelow: firstBelow,
      highestResult: roundDown2(rawOf(0)),
      lowestResult: roundDown2(rawOf(INPUTS - 1)),
      inputsWithResultBelowOne: below,
      shareOfResultsBelowOne: (below["0.98"] + below["0.99"]) / INPUTS,
    },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       2^32 inputs, ${(last - first + 1).toLocaleString("en-US")} targets, RTP ${(lowest.rtp * 100).toFixed(4)}% to ${(highest.rtp * 100).toFixed(4)}%`);

// The formula since 2026-11-26, 0.99 x 2^32 / (k + 1): its RTP at every target the game takes.
let lowestNow = { rtp: 1 };
for (let t = 101; t <= MAX_TARGET * 100; t++) { const e = enumerateSince20261126({ target: t / 100 }); if (e.rtp < lowestNow.rtp) lowestNow = e; }
const at = (t) => (enumerateSince20261126({ target: t }).rtp * 100).toFixed(4);
console.log(`since 2026-11-26  RTP ${at(1.01)} % at 1.01x, ${at(1000)} % at 1,000x, ${at(1000000)} % at 1,000,000x, lowest ${(lowestNow.rtp * 100).toFixed(4)} % at ${lowestNow.target}x`);

process.exit(failures ? 1 : 0);
