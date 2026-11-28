// Proves the exact RTP of every Hilo guess on every card and writes enumeration.json. Run: node duel/audits/hilo/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { factor, guesses } from "../../../provably-fair/hilo.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const floor2 = (m) => (Math.floor(m * 100 + 1e-9) / 100).toFixed(2);

// Every guess on every card: the chance to win times what a win multiplies the round by.
const perGuess = [];
for (let r = 1; r <= 13; r++) {
  for (const side of ["upper", "lower"]) {
    const g = guesses(r)[side];
    const chance = g.ranks / 13;
    perGuess.push({ card: ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"][r - 1], guess: g.label, chance, factor: factor(r, side), shown: `${floor2(factor(r, side))}x`, rtp: chance * factor(r, side) });
  }
}
const rtps = perGuess.map((g) => g.rtp);
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ guesses: perGuess.length, minRtp: Math.min(...rtps), maxRtp: Math.max(...rtps), note: "A round multiplies the factors of its guesses; the cards are independent, so every way of playing a round returns the product of these RTPs.", perGuess }, null, 2) + "\n");
console.log(`enumeration       ${perGuess.length} guesses, RTP ${(Math.min(...rtps) * 100).toFixed(6)}% to ${(Math.max(...rtps) * 100).toFixed(6)}% before the rakeback`);
