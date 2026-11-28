// Computes the exact RTP of every target from 1.01 to 5,000,000, writes rtp-by-config.csv and enumeration.json. Usage: node gamdom/audits/slide/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ACCEPTED, HEAVY_BELOW, MODULUS, enumerate, multiplierOf, weightUpTo } from "../../../provably-fair/slide.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
let failures = 0;

// Exact RTP of every target from 1.01 to 1,000 in steps of 0.01, and of a grid from there to 5,000,000, the
// highest target at the lowest stake. rtp is the chance times the target.
const targets = [];
for (let h = 101; h <= 100000; h++) targets.push(h / 100);
for (let t = 1001; t <= 5_000_000; t = Math.ceil(t * 1.01)) targets.push(t);
targets.push(5_000_000);
const rows = targets.map((t) => enumerate(t));
writeFileSync(
  `${audit}04-rtp-payouts/rtp-by-config.csv`,
  "target,lastWinningNum,chance,rtp\n" + rows.map((r) => [r.target, r.lastWinningNum, r.chance, r.rtp].join(",")).join("\n") + "\n",
);
// Every target from 1.01 to 5,000,000 in steps of 0.01. Up to 1,000 each target is
// computed. Above it, the targets between two neighbouring results v(n + 1) < t <= v(n) all win with the nums 0 to n,
// so the lowest RTP of that stretch is at the first target above v(n + 1) and the highest at the last one up to v(n).
let everyLo = { rtp: 2 }, everyHi = { rtp: 0 };
for (const r of rows) if (r.target <= 1000) {
  if (r.rtp < everyLo.rtp) everyLo = { target: r.target, rtp: r.rtp };
  if (r.rtp > everyHi.rtp) everyHi = { target: r.target, rtp: r.rtp };
}
for (let n = 0; ; n++) {
  const vn = multiplierOf(n), vNext = multiplierOf(n + 1);
  if (vn <= 1000) break;
  const first = (Math.floor(Math.round(vNext * 1e4) / 100) + 1) / 100;
  const last = Math.min(Math.floor(Math.round(vn * 1e4) / 100) / 100, 5_000_000);
  if (first > last || first <= 1000) continue;
  const chance = weightUpTo(n) / ACCEPTED;
  if (chance * first < everyLo.rtp) everyLo = { target: first, rtp: chance * first };
  if (chance * last > everyHi.rtp) everyHi = { target: last, rtp: chance * last };
}
if (enumerate(everyLo.target).rtp !== everyLo.rtp || enumerate(everyHi.target).rtp !== everyHi.rtp) {
  failures += 1;
  console.log("FAIL  every target: the stretch method and enumerate() disagree");
}
const by = (key, pick) => rows.reduce((a, b) => (pick(b[key], a[key]) ? b : a));
const lo = (k) => by(k, (x, y) => x < y);
const hi = (k) => by(k, (x, y) => x > y);
const brief = (r, k) => ({ target: r.target, [k]: r[k] });
writeFileSync(
  `${audit}04-rtp-payouts/enumeration.json`,
  JSON.stringify(
    {
      acceptedValues: ACCEPTED,
      modulus: MODULUS,
      numsWith233Values: HEAVY_BELOW,
      numsWith232Values: MODULUS - HEAVY_BELOW,
      targets: rows.length,
      everyTarget: { targets: 499_999_900, min: everyLo, max: everyHi },
      rtp: { min: brief(lo("rtp"), "rtp"), max: brief(hi("rtp"), "rtp") },
      examples: [1.01, 1.05, 1.1, 1.19, 1.2, 2, 10, 100, 1000, 1_000_000, 5_000_000].map((t) => rows.find((r) => r.target === t)),
    },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       ${rows.length} targets, RTP ${(lo("rtp").rtp * 100).toFixed(4)}% to ${(hi("rtp").rtp * 100).toFixed(4)}%; all 499,999,900 targets ${(everyLo.rtp * 100).toFixed(4)}% (at ${everyLo.target}x) to ${(everyHi.rtp * 100).toFixed(4)}%`);
process.exit(failures ? 1 : 0);
