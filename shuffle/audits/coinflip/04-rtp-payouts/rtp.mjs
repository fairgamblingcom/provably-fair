// Computes the exact RTP of every setting of Shuffle Coinflip and writes it next to this script. Run: node shuffle/audits/coinflip/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { MAX_COINS, classicMultiplier, enumerateTarget } from "../../../provably-fair/coinflip.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const payouts = read("payouts.json");

// Exact chance and RTP. Every flip is heads for exactly half of the 2^32 floats, so every sequence of flips has
// the same chance. Classic pays 1.96 at a chance of one half, Continuous 0.98 × 2^n at a chance of 1 / 2^n, Target
// 0.98 divided by its chance: the RTP is 98 % in every case. The payout is cut off after eight decimals.
const target = payouts.targetSettings.map(enumerateTarget);
const ladder = Array.from({ length: MAX_COINS }, (_, i) => ({ calls: i + 1, chance: 1 / 2 ** (i + 1), multiplier: classicMultiplier(i + 1), rtp: classicMultiplier(i + 1) / 2 ** (i + 1) }));
const rtps = [...target.map((t) => t.rtp), ...ladder.map((l) => l.rtp)];
writeFileSync(
  new URL("rtp-by-config.csv", import.meta.url),
  "mode,coinsOrCalls,min,chance,multiplier,multiplierStated,rtp\n" +
    ladder.map((l) => ["classic", l.calls, "", l.chance, l.multiplier, l.multiplier.toFixed(2), l.rtp].join(",")).join("\n") +
    "\n" +
    target.map((t) => ["target", t.coins, t.min, t.chance, t.multiplier, t.multiplierStated, t.rtp].join(",")).join("\n") +
    "\n",
);
const statedRtp = target.map((t) => Number(t.multiplierStated) * t.chance);
writeFileSync(
  new URL("enumeration.json", import.meta.url),
  JSON.stringify(
    { settings: rtps.length, targetSettings: target.length, classicCalls: ladder.length, minRtp: Math.min(...rtps), maxRtp: Math.max(...rtps), maxMultiplier: classicMultiplier(MAX_COINS), highestChanceTheGameTakesInTarget: Math.max(...target.map((t) => t.chance)), lowestChanceTheGameRefusesInTarget: Math.min(...payouts.targetSettings.filter((s) => s.min === s.lowestMinTheGameTakes && s.min > 1).map((s) => enumerateTarget({ coins: s.coins, min: s.min - 1 }).chance)), rtpIfTheStatedMultiplierWerePaid: { min: Math.min(...statedRtp), max: Math.max(...statedRtp) } },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       ${rtps.length} settings, RTP ${(Math.min(...rtps) * 100).toFixed(4)}% to ${(Math.max(...rtps) * 100).toFixed(4)}%`);
