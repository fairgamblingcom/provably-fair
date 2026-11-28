// Stake Hilo, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/hilo/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RANKS, enumerate, guesses } from "../../../provably-fair/hilo.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Exact chance and RTP of each of the 26 guesses as the first guess of a game. A later guess multiplies the
// expected return by its factor, which is 1 up to the unevenness of the cards.
const exact = RANKS.flatMap((_, i) => ["higher", "lower"].map((guess) => enumerate({ rank: i + 1, guess })));
const minRtp = Math.min(...exact.map((e) => e.rtp));
const maxRtp = Math.max(...exact.map((e) => e.rtp));
writeFileSync(
  `${here}rtp-by-config.csv`,
  "card,guess,winningRanks,statedChance,chance,multiplier,rtpAsFirstGuess,factorAsLaterGuess\n" + exact.map((e) => [e.rank, e.guess, e.winningRanks, e.statedChance, e.chance, e.multiplier, e.rtp, e.factorOfLaterGuess].join(",")).join("\n") + "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify({ guesses: exact.length, inputsPerFloat: 2 ** 32, minRtp, maxRtp, minFactorOfLaterGuess: Math.min(...exact.map((e) => e.factorOfLaterGuess)), maxFactorOfLaterGuess: Math.max(...exact.map((e) => e.factorOfLaterGuess)) }, null, 2) + "\n",
);
console.log(`enumeration       ${exact.length} guesses, RTP ${(minRtp * 100).toFixed(6)}% to ${(maxRtp * 100).toFixed(6)}%`);

