// Stake Video Poker, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/video-poker/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DECK, LINES, PAYS, enumerate, inputsPerIndex } from "../../../provably-fair/video-poker.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const table = read("payouts.json");

// The RTP when the player always holds the cards with the highest expected payout: every first hand, every way
// to hold, every draw. The result depends on how the player holds, so the returns of two fixed ways are listed too.
const exact = enumerate();
const stated = Number((table.statedRtp.value / 100).toFixed(6));
writeFileSync(
  `${here}rtp-by-config.csv`,
  "line,multiplier,firstHandsThatMakeIt,chanceWithBestHolds,shareOfRtp\n" +
    LINES.map((line) => [line, PAYS[line], exact.dealtLines[line], exact.chanceByLine[line], exact.chanceByLine[line] * PAYS[line]].join(",")).join("\n") +
    "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify(
    {
      deck: "one deck of 52 cards, every order equally likely",
      firstHands: exact.firstHands,
      waysToHold: 32,
      statedByStake: stated,
      rtpWithBestHolds: exact.rtp,
      houseEdgeWithBestHolds: 1 - exact.rtp,
      belowStated: stated - exact.rtp,
      rtpKeepingAllFiveCards: exact.rtpKeepingAllFive,
      rtpDrawingFiveNewCards: exact.rtpDrawingAllFive,
      chanceByLineWithBestHolds: exact.chanceByLine,
      firstHandsByNumberOfCardsTheBestHoldKeeps: exact.bestHoldSizes,
      maxMultiplier: Math.max(...Object.values(PAYS)),
      inputsPerPickOfFirstCard: { min: Number(inputsPerIndex(DECK).reduce((a, b) => (a < b ? a : b))), max: Number(inputsPerIndex(DECK).reduce((a, b) => (a > b ? a : b))) },
    },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       ${exact.firstHands.toLocaleString("en-US")} first hands with 32 ways to hold each, RTP with the best holds ${(exact.rtp * 100).toFixed(4)}% (Stake states ${(stated * 100).toFixed(2)}%)`);

