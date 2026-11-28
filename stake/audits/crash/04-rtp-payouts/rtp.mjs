// Stake Crash, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/crash/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { INPUTS, edgeHolds, enumerate } from "../../../provably-fair/crash.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Exact chance and RTP of every a cash-out target from 1.01x to 1,000,000x in steps of 0.01, over all 2^32 values of n,
// and a check at every target whether the formula in double precision gives the same count as exact arithmetic.
const listed = [1.01, 1.1, 1.5, 2, 3, 5, 10, 100, 1000, 10000, 100000, 1000000].map((t) => enumerate(t));
writeFileSync(`${here}rtp-by-config.csv`, "target,winningInputs,chance,rtp\n" + listed.map((e) => [e.target, e.winningInputs, e.chance, e.rtp].join(",")).join("\n") + "\n");
// Where the exact value of a round is exactly the target, double precision can land one hundredth below it: for
// n = 3,221,225,471 the exact value is 1.32, the formula in double precision gives 1.3199999999999998 and shows 1.31.
// At such a target one of the 2^32 values wins in exact arithmetic and loses in double precision. Which of the two
// the server uses no round on file shows, so both are listed.
let lowest = { rtp: 2 }, highest = { rtp: 0 };
const doublePrecisionDiffers = [];
for (let h = 101; h <= 100_000_000; h++) {
  const e = enumerate(h / 100);
  if (e.rtp < lowest.rtp) lowest = e;
  if (e.rtp > highest.rtp) highest = e;
  if (!edgeHolds(h / 100)) doublePrecisionDiffers.push({ target: e.target, winningInputsExact: e.winningInputs, winningInputsDouble: e.winningInputs - 1, rtpExact: e.rtp, rtpDouble: ((e.winningInputs - 1) / INPUTS) * e.target });
}
const lowestDouble = doublePrecisionDiffers.reduce((a, d) => (d.rtpDouble < a.rtp ? { target: d.target, rtp: d.rtpDouble } : a), { target: lowest.target, rtp: lowest.rtp });
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify({ inputs: INPUTS, targets: 99_999_900, minRtp: lowest.rtp, lowest: lowest.target, maxRtp: highest.rtp, highest: highest.target, lowestIfDoublePrecision: lowestDouble, doublePrecisionDiffers, listed }, null, 2) + "\n",
);
console.log(`enumeration       2^32 values, 99,999,900 targets, RTP ${(lowest.rtp * 100).toFixed(4)}% (at ${lowest.target}x) to ${(highest.rtp * 100).toFixed(4)}% (at ${highest.target}x); double precision drops one value at ${doublePrecisionDiffers.length} targets, by at most ${(Math.max(...doublePrecisionDiffers.map((d) => d.rtpExact - d.rtpDouble)) * 100).toFixed(4)} percentage points`);

