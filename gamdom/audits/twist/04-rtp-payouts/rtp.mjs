// Computes the exact expected return of one spin in every state and writes rtp-by-config.csv and enumeration.json. Usage: node gamdom/audits/twist/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BONUS_MULTIPLIERS, ORDER, TABLE, applySymbol, potential } from "../../../provably-fair/twist.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));

// The expected value of one spin in every state, in stakes: every symbol's weight times what the spin adds to the bank
// or pays at once. A bonus pays 100 to 500 times the stake, 300 on average, and takes the sun's 205 from the bank.
const states = Object.keys(TABLE).map((key) => {
  const state = { planet: +key[0], sun: +key[1], moon: +key[2] };
  let ev = 0;
  ORDER.forEach((symbol, i) => {
    const { next, bounce, bonusTriggered } = applySymbol(symbol, state);
    let m = bounce ? bounce.multiplier : potential(next) - potential(state);
    if (bonusTriggered) m = BONUS_MULTIPLIERS.reduce((a, b) => a + b, 0) / BONUS_MULTIPLIERS.length + potential(next) - potential(state);
    ev += (TABLE[key][i] / 1e6) * m;
  });
  return { key, ev };
});
const lo = states.reduce((a, b) => (b.ev < a.ev ? b : a));
const hi = states.reduce((a, b) => (b.ev > a.ev ? b : a));
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "state(planet sun moon),expectedReturnOfOneSpin\n" + states.map((s) => `${s.key},${s.ev}`).join("\n") + "\n");
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ states: states.length, lowest: lo, highest: hi, emptyState: states.find((s) => s.key === "000") }, null, 2) + "\n");
console.log(`enumeration       ${states.length} states, one spin returns ${(lo.ev * 100).toFixed(4)}% to ${(hi.ev * 100).toFixed(4)}%`);
