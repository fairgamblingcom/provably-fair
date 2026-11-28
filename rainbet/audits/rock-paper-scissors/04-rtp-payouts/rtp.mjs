// Computes the exact RTP of cashing out after every number of wins; writes enumeration.json and rtp-by-config.csv. Usage: node rainbet/audits/rock-paper-scissors/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const { maxMultiplier, maxPayout, betLimits } = read("04-rtp-payouts/multiplier-rule.json");

// After w wins the multiplier is 1.96 * 2^(w - 1), at most 10,000x. Exact in hundredths: 196 * 2^(w - 1).
const multiplier = (w) => (w === 0 ? 0 : Math.min((196 * 2 ** (w - 1)) / 100, maxMultiplier));

// Exact RTP of cashing out after w wins in manual mode. A round is a win, a draw or a loss with 1/3 each, and a draw
// repeats the round, so w wins in a row are reached with (1/2)^w. The edge of 2 % sits once in the first multiplier.
// The 10,000x cap and the maximum payout of 500,000 (500,000 / bet) cut the multiplier. Auto mode: one round, a draw
// pays 0.98x.
const out = [];
for (let w = 1; w <= 20; w++) {
  const m = multiplier(w), p = 0.5 ** w;
  out.push({ wins: w, multiplierWithoutCap: (196 * 2 ** (w - 1)) / 100, multiplier: m, chance: p, rtp: m * p, capAppliesAboveBet: maxPayout / m, rtpAtMaxBet: Math.min(m, maxPayout / betLimits.max) * p });
}
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "wins,multiplierWithoutCap,multiplier,chance,rtp,capAppliesAboveBet,rtpAtMaxBet\n" + out.map((r) => [r.wins, r.multiplierWithoutCap, r.multiplier, r.chance, r.rtp, r.capAppliesAboveBet, r.rtpAtMaxBet].join(",")).join("\n") + "\n");
const below = out.filter((r) => r.multiplier === r.multiplierWithoutCap);
const firstCapped = out.find((r) => r.multiplier < r.multiplierWithoutCap);
const firstPayoutCapped = out.find((r) => r.capAppliesAboveBet < betLimits.max);
const autoRtp = (1 / 3) * 1.96 + (1 / 3) * 0.98;
writeFileSync(
  `${audit}04-rtp-payouts/enumeration.json`,
  JSON.stringify({ manualBelowCap: { wins: `1 to ${below.at(-1).wins}`, rtpMin: Math.min(...below.map((r) => r.rtp)), rtpMax: Math.max(...below.map((r) => r.rtp)) }, multiplierCap: { fromWins: firstCapped.wins, rtp: firstCapped.rtp }, maxPayoutAtHighestBet: { fromWins: firstPayoutCapped.wins, capAppliesAboveBet: firstPayoutCapped.capAppliesAboveBet, rtp: firstPayoutCapped.rtpAtMaxBet }, autoModeOneRound: autoRtp }, null, 2) + "\n",
);
console.log(`enumeration       manual 1 to ${below.at(-1).wins} wins: RTP ${(below[0].rtp * 100).toFixed(4)}%; the 10,000x cap from win ${firstCapped.wins} (${(firstCapped.rtp * 100).toFixed(2)}%); at the highest bet the maximum payout from win ${firstPayoutCapped.wins} (${(firstPayoutCapped.rtpAtMaxBet * 100).toFixed(2)}%); auto mode ${(autoRtp * 100).toFixed(4)}%`);
