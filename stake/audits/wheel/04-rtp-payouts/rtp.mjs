// Stake Wheel, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/wheel/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RISKS, SEGMENTS, enumerate, inputsPerIndex } from "../../../provably-fair/wheel.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

const settings = SEGMENTS.flatMap((segments) => RISKS.map((risk) => ({ segments, risk })));
const exact = settings.map(enumerate);

// Exact chance of every multiplier and exact RTP of all 15 settings, over all 2^32 floats.
const minRtp = Math.min(...exact.map((e) => e.rtp));
const maxRtp = Math.max(...exact.map((e) => e.rtp));
writeFileSync(
  `${here}rtp-by-config.csv`,
  "segments,risk,maxMultiplier,chanceOfMaxMultiplier,rtp\n" +
    exact.map((e) => [e.segments, e.risk, e.maxMultiplier, e.multipliers.at(-1).chance, e.rtp].join(",")).join("\n") +
    "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify(
    {
      settings: exact.length,
      inputsPerFloat: 2 ** 32,
      inputsPerSegment: Object.fromEntries(SEGMENTS.map((n) => [n, Object.fromEntries([...new Set(inputsPerIndex(n))].map((c) => [c, inputsPerIndex(n).filter((x) => x === c).length]))])),
      minRtp,
      maxRtp,
      maxMultiplier: Math.max(...exact.map((e) => e.maxMultiplier)),
      settingsInDetail: exact,
    },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       ${exact.length} settings, RTP ${(minRtp * 100).toFixed(6)}% to ${(maxRtp * 100).toFixed(6)}%`);

