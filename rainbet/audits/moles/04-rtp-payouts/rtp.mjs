// Computes the exact RTP of every number of moles and rounds; writes enumeration.json and rtp-by-config.csv. Usage: node rainbet/audits/moles/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(new URL("../", import.meta.url));
const CAP = 1_000_000, MAX_PAYOUT = 1_000_000, MAX_BET = 10_000;

// The multiplier after round r with k moles: min((7/k)^(r-1) * 7 * 0.96 / k, 1,000,000), rounded down to two
// decimals. Exact in integers: floor(96 * 7^r / k^r) hundredths.
const uncapped = (k, r) => (96n * 7n ** BigInt(r)) / BigInt(k) ** BigInt(r);
const multiplier = (k, r) => { const c = uncapped(k, r); return c > BigInt(CAP) * 100n ? CAP : Number(c) / 100; };

// Exact RTP of cashing out after r rounds with k moles: the multiplier times (k/7)^r. The edge of 4 % is taken once,
// not per round. The game sets no limit on the rounds; rounds 1 to 20 are listed. The multiplier cap of 1,000,000x and
// the maximum payout of 1,000,000 (which caps the multiplier at 1,000,000 / bet) are applied.
const out = [];
for (let k = 1; k <= 6; k++) for (let r = 1; r <= 20; r++) {
  const m = multiplier(k, r), p = (k / 7) ** r, raw = Number(uncapped(k, r)) / 100;
  out.push({ moles: k, rounds: r, multiplierWithoutCap: raw, multiplier: m, capped: raw > CAP, rtp: m * p, capAppliesAboveBet: MAX_PAYOUT / m, rtpAtMaxBet: Math.min(m, MAX_PAYOUT / MAX_BET) * p });
}
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "moles,rounds,multiplierWithoutCap,multiplier,cappedAt1000000x,rtp,capAppliesAboveBet,rtpAtMaxBet\n" + out.map((r) => [r.moles, r.rounds, r.multiplierWithoutCap, r.multiplier, r.capped, r.rtp, r.capAppliesAboveBet, r.rtpAtMaxBet].join(",")).join("\n") + "\n");
const below = out.filter((r) => !r.capped).map((r) => r.rtp);
const perMoles = Array.from({ length: 6 }, (_, i) => {
  const rows = out.filter((r) => r.moles === i + 1);
  const firstCapped = rows.find((r) => r.capped);
  return { moles: i + 1, firstGuessMultiplier: rows[0].multiplier, firstGuessRtp: rows[0].rtp, firstRoundCappedAt1000000x: firstCapped?.rounds ?? null, rtpAtThatRound: firstCapped?.rtp ?? null, rtpAfter20Rounds: rows[19].rtp, firstRoundCappedAtMaxBet: rows.find((r) => r.capAppliesAboveBet < MAX_BET)?.rounds ?? null };
});
const minBelow = out.find((r) => !r.capped && r.rtp === Math.min(...below));
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ plans: out.length, belowTheCap: { min: { moles: minBelow.moles, rounds: minBelow.rounds, rtp: minBelow.rtp }, max: Math.max(...below) }, cappedPlans: out.filter((r) => r.capped).length, plansCappedAtMaxBet: out.filter((r) => r.capAppliesAboveBet < MAX_BET).length, perMoles }, null, 2) + "\n");
console.log(`enumeration       ${out.length} plans (1 to 6 moles, 1 to 20 rounds): below the cap ${(Math.min(...below) * 100).toFixed(4)}% to ${(Math.max(...below) * 100).toFixed(4)}%; ${out.filter((r) => r.capped).length} plans pass 1,000,000x, ${out.filter((r) => r.capAppliesAboveBet < MAX_BET).length} are capped at the highest bet`);
