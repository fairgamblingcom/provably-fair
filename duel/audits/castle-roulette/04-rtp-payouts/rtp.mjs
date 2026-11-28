// Proves the exact chance and RTP of every Castle Roulette sector and writes enumeration.json. Run: node duel/audits/castle-roulette/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SECTORS, chance, rtp } from "../../../provably-fair/castle-roulette.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));

// Chance of a sector = sum of the chances of its results (32-bit value mod 48, so 0 to 15 are slightly likelier).
const perSector = SECTORS.map((s) => {
  let p = 0;
  for (let r = s.from; r <= s.to; r++) p += chance(r);
  return { multiplier: s.multiplier, results: `${s.from} to ${s.to}`, chance: p, rtp: rtp(s.multiplier) };
});
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ rule: "result = first 32 bits of the HMAC modulo 48; 0 is 48x, 1-2 24x, 3-5 16x, 6-11 8x, 12-23 4x, 24-47 2x; a win pays the multiplier times the stake", chanceOfEachResult: { "0 to 15": chance(0), "16 to 47": chance(16) }, perSector }, null, 2) + "\n");
console.log(`enumeration       RTP ${perSector.map((s) => `${s.multiplier}x ${(s.rtp * 100).toFixed(7)} %`).join(", ")}`);
