// Computes the exact RTP of every setting of Shuffle Hilo and writes it next to this script. Run: node shuffle/audits/hilo/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { inputsPerIndex } from "../../../provably-fair/core.mjs";
import { RETURN, guesses, rankOf } from "../../../provably-fair/hilo.mjs";

// Chance and multiplier of every guess, by the card shown. A guess that wins on k of the 13 ranks pays 13 / k, and
// the multiplier of a round starts at 0.99, so every plan that ends in a cash-out returns 99 %. With an unlimited
// deck a rank has the chance 4 / 52 = 1 / 13 up to the unevenness of the draw: 52 does not divide 2^32.
const table = Array.from({ length: 13 }, (_, i) => {
  const value = i + 1;
  const { up, down } = guesses(value);
  return { card: value === 1 ? "A" : rankOf((value - 2) * 4), up: up.label, upChance: up.ranks / 13, upMultiplier: (RETURN * 13) / up.ranks, down: down.label, downChance: down.ranks / 13, downMultiplier: (RETURN * 13) / down.ranks };
});
const perCard = inputsPerIndex(52).map(Number);
writeFileSync(new URL("rtp-by-config.csv", import.meta.url), "card,up,upChance,upMultiplierAsFirstGuess,down,downChance,downMultiplierAsFirstGuess,rtp\n" + table.map((r) => [r.card, r.up, r.upChance, r.upMultiplier, r.down, r.downChance, r.downMultiplier, RETURN].join(",")).join("\n") + "\n");
writeFileSync(
  new URL("enumeration.json", import.meta.url),
  JSON.stringify({ rtp: RETURN, guesses: table, inputsPerCard: { min: Math.min(...perCard), max: Math.max(...perCard) }, maxRelativeDeviationPerCard: Math.max(...perCard) / (2 ** 32 / 52) - 1 }, null, 2) + "\n",
);
console.log(`enumeration       13 cards, 26 guesses, RTP ${(RETURN * 100).toFixed(4)}% to ${(RETURN * 100).toFixed(4)}%`);
