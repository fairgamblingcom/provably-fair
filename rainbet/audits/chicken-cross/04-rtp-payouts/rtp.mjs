// Computes the exact RTP of every risk level and number of lanes; writes lanes.json, enumeration.json and rtp-by-config.csv. Usage: node rainbet/audits/chicken-cross/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { difficulties, survivalMultiplier, toString, winCount } from "../../../provably-fair/chicken-cross.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const MAX_PAYOUT = 1_000_000, MAX_BET = 10_000;
const lanes = Object.fromEntries(Object.entries(difficulties).map(([d, { maxRounds }]) => [d, Array.from({ length: maxRounds }, (_, i) => Number(toString(survivalMultiplier(d, i + 1))))]));

// Exact RTP of cashing out after n lanes: the lane's multiplier times the exact share of the 2^32 values whose hidden
// multiplier reaches it. The edge of 4 % sits once in the hidden multiplier, not per lane. The maximum payout caps the
// win at 1,000,000 / bet.
const out = [];
for (const risk of Object.keys(lanes)) lanes[risk].forEach((m, i) => {
  const [w, T] = winCount(risk, i + 1);
  out.push({ risk, lanes: i + 1, multiplier: m, winChance: w / T, rtp: (w / T) * m, capAppliesAboveBet: MAX_PAYOUT / m, rtpAtMaxBet: (w / T) * Math.min(m, MAX_PAYOUT / MAX_BET) });
});
writeFileSync(`${audit}04-rtp-payouts/lanes.json`, JSON.stringify({ source: "Lane multipliers computed with the formula of Rainbet's verifier code, (1 - 0.04) / (C(safe, n) / C(total, n)) rounded half up to two decimals; every lane multiplier of the session and the lanes shown in the game (03-game-logic) match", lanes }, null, 1) + "\n");
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "risk,lanes,multiplier,winChance,rtp,capAppliesAboveBet,rtpAtMaxBet\n" + out.map((r) => [r.risk, r.lanes, r.multiplier, r.winChance, r.rtp, r.capAppliesAboveBet, r.rtpAtMaxBet].join(",")).join("\n") + "\n");
const rtps = out.map((r) => r.rtp);
const minRow = out.find((r) => r.rtp === Math.min(...rtps));
const capped = out.filter((r) => r.capAppliesAboveBet < MAX_BET);
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ plans: out.length, min: { risk: minRow.risk, lanes: minRow.lanes, rtp: minRow.rtp }, max: Math.max(...rtps), maxPayout: MAX_PAYOUT, plansCappedAtSomeBet: capped.map((r) => ({ risk: r.risk, lanes: r.lanes, capAppliesAboveBet: r.capAppliesAboveBet, rtpAtMaxBet: r.rtpAtMaxBet })) }, null, 2) + "\n");
console.log(`enumeration       ${out.length} plans: RTP ${(Math.min(...rtps) * 100).toFixed(4)}% (${minRow.risk}, ${minRow.lanes} lanes) to ${(Math.max(...rtps) * 100).toFixed(4)}%; the maximum payout caps ${capped.length} plans at the highest bet`);
