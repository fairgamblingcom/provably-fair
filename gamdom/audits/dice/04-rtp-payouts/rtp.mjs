// Computes the exact chance and RTP of all 19,599 settings, writes rtp-by-config.csv and enumeration.json. Usage: node gamdom/audits/dice/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { UNIFORM_MAX } from "../../../provably-fair/core.mjs";
import { VALUES, enumerate, settingOf } from "../../../provably-fair/dice.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));

// Exact chance and RTP of every setting the game takes: a chance from 0.02 % to 98 % (Roll Under) or 98.01 %
// (Roll Over) in steps of 0.01. The payout is cut to whole units of 0.000001, which the RTP below leaves out; at a
// stake of 0.01 it can cost one unit, as in bet 3.
const all = [];
for (let h = 2; h <= 9800; h++) all.push(enumerate(settingOf("under", h)));
for (let h = 2; h <= 9801; h++) all.push(enumerate(settingOf("over", h)));
const lowest = all.reduce((a, b) => (b.rtp < a.rtp ? b : a));
const highest = all.reduce((a, b) => (b.rtp > a.rtp ? b : a));
const brief = (e) => ({ rollType: e.rollType, rollOver: e.rollOver, winningValues: e.winningValues, chance: e.chance, multiplier: e.multiplier, rtp: e.rtp });
writeFileSync(
  `${audit}04-rtp-payouts/rtp-by-config.csv`,
  "rollType,rollOver,winningValues,chance,multiplier,rtp\n" + all.map((e) => [e.rollType, e.rollOver, e.winningValues, e.chance, e.multiplier, e.rtp].join(",")).join("\n") + "\n",
);
writeFileSync(
  `${audit}04-rtp-payouts/enumeration.json`,
  JSON.stringify(
    {
      acceptedValues: UNIFORM_MAX + 1,
      rolls: VALUES,
      inputsPerRoll: { roll0: 1001, everyOtherRoll: 1000 },
      settings: all.length,
      minRtp: lowest.rtp,
      maxRtp: highest.rtp,
      lowest: brief(lowest),
      highest: brief(highest),
      meanRtp: all.reduce((sum, e) => sum + e.rtp, 0) / all.length,
    },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       ${all.length} settings, RTP ${(lowest.rtp * 100).toFixed(8)}% to ${(highest.rtp * 100).toFixed(8)}%`);
