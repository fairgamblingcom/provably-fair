// Computes the exact chance and RTP of every setting, writes rtp-by-config.csv and enumeration.json. Usage: node gamdom/audits/pocket-dice/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SETTINGS, enumerate, faceCounts } from "../../../provably-fair/pocket-dice.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const rows = SETTINGS.map((s) => enumerate(s));
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "direction,target,ways,chance,multiplier,rtp\n" + rows.map((r) => [r.direction, r.target, r.ways, r.chance, r.multiplier, r.rtp].join(",")).join("\n") + "\n");
const span = (k) => {
  const s = [...rows].sort((a, b) => a[k] - b[k]);
  return { min: { direction: s[0].direction, target: s[0].target, [k]: s[0][k] }, max: { direction: s.at(-1).direction, target: s.at(-1).target, [k]: s.at(-1)[k] } };
};
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ settings: rows.length, faceCountsOf65536: faceCounts(), rtp: span("rtp") }, null, 2) + "\n");
console.log(`enumeration       ${rows.length} settings, RTP ${(span("rtp").min.rtp * 100).toFixed(4)}% to ${(span("rtp").max.rtp * 100).toFixed(4)}%`);
