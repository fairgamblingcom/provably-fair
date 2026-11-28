// Computes the exact RTP of every setting of Shuffle Dice and writes it next to this script. Run: node shuffle/audits/dice/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { MAX_CHANCE, MIN_CHANCE, OUTCOMES, enumerate, inputsPerRoll } from "../../../provably-fair/dice.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));

// Exact chance and RTP of every configuration, counted over all 2^32 inputs.
const { configurations } = read("payouts.json");
const counts = inputsPerRoll();
const exact = configurations.map((c) => enumerate(c, counts));
const inputs = counts.reduce((a, b) => a + b, 0);
const spread = {};
for (const n of counts) spread[n] = (spread[n] ?? 0) + 1;
const rtps = exact.map((e) => e.rtp);
const rtpsIfTargetWins = exact.map((e) => e.rtpIfTargetWins);
writeFileSync(
  new URL("rtp-by-config.csv", import.meta.url),
  "target,direction,winningRolls,winningInputs,chance,statedChance,multiplier,rtp,rtpIfTargetWins\n" +
    exact.map((e) => [e.target, e.direction, e.winningRolls, e.winningInputs, e.chance, e.statedChance, e.multiplier, e.rtp, e.rtpIfTargetWins].join(",")).join("\n") +
    "\n",
);
// Every setting the game takes: a stated chance from 0.01 % to 98 % in steps of 0.01, in both directions. The
// multiplier is rounded to four decimals, so the RTP moves a little from setting to setting.
const all = [];
for (let hundredths = Math.round(MIN_CHANCE * 100); hundredths <= Math.round(MAX_CHANCE * 100); hundredths++) {
  all.push(enumerate({ target: hundredths / 100, direction: "under" }, counts), enumerate({ target: (10000 - hundredths) / 100, direction: "over" }, counts));
}
const lowest = all.reduce((a, b) => (b.rtp < a.rtp ? b : a));
const highest = all.reduce((a, b) => (b.rtp > a.rtp ? b : a));
const brief = (e) => ({ target: e.target, direction: e.direction, statedChance: e.statedChance, multiplier: e.multiplier, rtp: e.rtp });
const every = { settings: all.length, minRtp: lowest.rtp, maxRtp: highest.rtp, lowest: brief(lowest), highest: brief(highest), meanRtp: all.reduce((sum, e) => sum + e.rtp, 0) / all.length };
writeFileSync(
  new URL("enumeration.json", import.meta.url),
  JSON.stringify(
    {
      rolls: OUTCOMES,
      inputs,
      rollsByInputCount: spread,
      minRtp: Math.min(...rtps),
      maxRtp: Math.max(...rtps),
      ifTargetWins: { minRtp: Math.min(...rtpsIfTargetWins), maxRtp: Math.max(...rtpsIfTargetWins) },
      allSettings: every,
    },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       2^32 inputs, ${OUTCOMES} rolls, ${all.length} settings, RTP ${(lowest.rtp * 100).toFixed(4)}% to ${(highest.rtp * 100).toFixed(4)}%`);
