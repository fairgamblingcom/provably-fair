// Computes the exact RTP of every setting of Shuffle Chicken and writes it next to this script. Run: node shuffle/audits/chicken/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { LANES, RETURN, TOTAL_LANES, enumerate, multiplier, multiplierFraction } from "../../../provably-fair/chicken.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
// A positive multiplier cut off after `places` decimals, from its exact fraction.
const cut = ([numerator, denominator], places) => {
  const u = (numerator * 10n ** BigInt(places)) / denominator;
  const text = u.toString().padStart(places + 1, "0");
  return `${text.slice(0, text.length - places)}.${text.slice(text.length - places)}`;
};
let failures = 0;

// The multipliers the game lists on the road must be the ones of the rule, cut off after two decimals. Where the
// exact multiplier has two decimals itself, the game may show one hundredth less: those lanes are counted.
const payouts = read("payouts.json");
const shownLower = [];
let lanesChecked = 0;
for (const list of payouts.laneMultipliersShown) {
  if (list.multipliers.length !== LANES[list.difficulty]) {
    failures += 1;
    console.log(`FAIL  ${list.difficulty}: the game lists ${list.multipliers.length} lanes`);
  }
  list.multipliers.forEach((shown, i) => {
    lanesChecked += 1;
    const [numerator, denominator] = multiplierFraction(list, i + 1);
    const exactText = cut([numerator, denominator], 2);
    if (shown === exactText) return;
    const round = (numerator * 100n) % denominator === 0n;
    if (round && Math.abs(Number(shown) - (Number(exactText) - 0.01)) < 1e-9) shownLower.push({ difficulty: list.difficulty, lane: i + 1, shown, exact: exactText });
    else {
      failures += 1;
      console.log(`FAIL  ${list.difficulty} lane ${i + 1}: the game shows ${shown}, the rule gives ${exactText}`);
    }
  });
}
console.log(`lane multipliers  ${lanesChecked} shown (${shownLower.length} of them one hundredth low), ${failures} failures`);

// Chance, multiplier and RTP of every plan: four difficulties, cash out after 1 lane up to all lanes. The chances
// are those of perfectly even draws.
const plans = Object.keys(LANES).flatMap((difficulty) => Array.from({ length: LANES[difficulty] }, (_, i) => enumerate({ difficulty, lanes: i + 1 })));
const top = plans.reduce((a, b) => (b.multiplier > a.multiplier ? b : a));
writeFileSync(new URL("rtp-by-config.csv", import.meta.url), "difficulty,lanes,chance,multiplier,rtp\n" + plans.map((p) => [p.difficulty, p.lanes, p.chance, p.multiplier, p.rtp].join(",")).join("\n") + "\n");
let deviation = 1;
for (let i = 0; i < TOTAL_LANES - LANES.expert; i++) deviation *= 1 + (TOTAL_LANES - i) / 2 ** 32;
writeFileSync(
  new URL("enumeration.json", import.meta.url),
  JSON.stringify({ plans: plans.length, minRtp: RETURN, maxRtp: RETURN, maxMultiplier: top.multiplier, maxMultiplierAt: { difficulty: top.difficulty, lanes: top.lanes }, topMultiplierByDifficulty: Object.fromEntries(Object.keys(LANES).map((d) => [d, multiplier({ difficulty: d }, LANES[d])])), maxRelativeDeviation: deviation - 1, laneMultipliersShownOneHundredthLow: shownLower }, null, 2) + "\n",
);
console.log(`enumeration       ${plans.length} plans, RTP ${(RETURN * 100).toFixed(4)}% to ${(RETURN * 100).toFixed(4)}%`);

process.exit(failures ? 1 : 0);
