// Computes the exact RTP of every plan (mines, picks), writes rtp-by-config.csv and enumeration.json. Usage: node gamdom/audits/mines/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FIELD, fairChance, firstMineCounts, multiplier } from "../../../provably-fair/mines.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));

// RTP of every plan (mines, picks) if every set of mines were equally likely. The 16-bit floats leave each position
// a chance of 2,621 or 2,622 in 65,536 to be the first mine; that is reported apart.
const plans = [];
for (let m = 1; m < FIELD; m++) {
  for (let k = 1; k <= FIELD - m; k++) {
    const x = multiplier(m, k);
    const p = fairChance(m, k);
    plans.push({ mines: m, picks: k, multiplier: x, chance: p, rtp: p * x });
  }
}
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "mines,picks,multiplier,chance,rtp\n" + plans.map((p) => Object.values(p).join(",")).join("\n") + "\n");
const range = (k) => {
  const s = [...plans].sort((a, b) => a[k] - b[k]);
  return { min: { mines: s[0].mines, picks: s[0].picks, [k]: s[0][k] }, max: { mines: s.at(-1).mines, picks: s.at(-1).picks, [k]: s.at(-1)[k] } };
};
const counts = firstMineCounts();
writeFileSync(
  `${audit}04-rtp-payouts/enumeration.json`,
  JSON.stringify({ plans: plans.length, rtp: range("rtp"), firstMineCountsOf65536: counts }, null, 2) + "\n",
);
console.log(`enumeration       ${plans.length} plans, RTP ${(range("rtp").min.rtp * 100).toFixed(4)}% to ${(range("rtp").max.rtp * 100).toFixed(4)}%`);
