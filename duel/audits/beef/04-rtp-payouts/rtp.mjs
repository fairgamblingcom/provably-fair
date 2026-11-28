// Proves the exact RTP of every Beef cash-out point (multiplier times survival chance) and writes enumeration.json. Run: node duel/audits/beef/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DEATH_POINTS, survival } from "../../../provably-fair/beef.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
let failures = 0;
const check = (id, what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
};
const config = read("04-rtp-payouts/payout-tables.json");
const level = { easy: "1", medium: "2", hard: "3", extreme: "4" };

// RTP of cashing out at step s = multiplier(s) × chance to survive s steps. The chance must equal the one in the game's config.
const perStep = [];
for (const d of Object.keys(DEATH_POINTS)) {
  config.payoutTables[level[d]].forEach((m, i) => {
    const s = i + 1;
    check(`${d} step ${s}`, "chance in the config", survival(d, s).toFixed(12), Number(config.probabilities[level[d]][i]).toFixed(12));
    perStep.push({ difficulty: d, step: s, multiplier: Number(m), chance: survival(d, s), rtp: Number(m) * survival(d, s) });
  });
}
const rtps = perStep.map((p) => p.rtp);
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ steps: perStep.length, minRtp: Math.min(...rtps), maxRtp: Math.max(...rtps), perStep }, null, 2) + "\n");
console.log(`enumeration       ${perStep.length} cash-out points, RTP ${(Math.min(...rtps) * 100).toFixed(6)} % to ${(Math.max(...rtps) * 100).toFixed(6)} % before the rakeback`);
process.exit(failures ? 1 : 0);
