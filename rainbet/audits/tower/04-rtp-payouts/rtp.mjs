// Checks the ladder against the game's formula and computes the exact RTP of every risk level and number of rows; writes enumeration.json and rtp-by-config.csv. Usage: node rainbet/audits/tower/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const { ladder, tiles, maxPayout, betLimits } = read("04-rtp-payouts/ladder.json");

// The ladder against the formula of the game's code, and the exact RTP of cashing out after n rows: the multiplier
// times (safe / tiles)^n. The edge of 4 % is applied once, not per row. The maximum payout caps the win at
// maxPayout / bet: the bet above which the cap applies and the RTP at the highest bet are listed too.
const out = [];
let ladderMismatches = 0;
for (const risk of Object.keys(ladder)) {
  const { tiles: t, safe } = tiles[risk];
  ladder[risk].forEach((m, i) => {
    const n = i + 1;
    const formula = Math.floor(Math.round((t / safe) ** (n - 1) * ((t * 0.96) / safe) * 1e8) / 1e6) / 100;
    if (formula !== m) { ladderMismatches += 1; console.log(`FAIL  ladder ${risk} row ${n}: table ${m}, formula ${formula}`); }
    const p = (safe / t) ** n;
    const capAbove = maxPayout / m;
    out.push({ risk, rows: n, multiplier: m, rtp: m * p, capAppliesAboveBet: capAbove, rtpAtMaxBet: Math.min(m, maxPayout / betLimits.max) * p });
  });
}
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "risk,rows,multiplier,rtp,capAppliesAboveBet,rtpAtMaxBet\n" + out.map((r) => [r.risk, r.rows, r.multiplier, r.rtp, r.capAppliesAboveBet, r.rtpAtMaxBet].join(",")).join("\n") + "\n");
const rtps = out.map((r) => r.rtp);
const capped = out.filter((r) => r.capAppliesAboveBet < betLimits.max);
const minRow = out.find((r) => r.rtp === Math.min(...rtps));
writeFileSync(
  `${audit}04-rtp-payouts/enumeration.json`,
  JSON.stringify({ plans: out.length, min: { risk: minRow.risk, rows: minRow.rows, rtp: minRow.rtp }, max: Math.max(...rtps), ladderMatchesFormula: ladderMismatches === 0, maxPayout, plansCappedAtSomeBet: capped.map((r) => ({ risk: r.risk, rows: r.rows, capAppliesAboveBet: r.capAppliesAboveBet, rtpAtMaxBet: r.rtpAtMaxBet })) }, null, 2) + "\n",
);
console.log(`enumeration       ${out.length} plans: RTP ${(Math.min(...rtps) * 100).toFixed(4)}% (${minRow.risk}, ${minRow.rows} rows) to ${(Math.max(...rtps) * 100).toFixed(4)}%; ladder ${ladderMismatches ? "DIFFERS from" : "matches"} the formula; the maximum payout caps ${capped.length} plans at the highest bet`);

if (ladderMismatches) process.exit(1);
