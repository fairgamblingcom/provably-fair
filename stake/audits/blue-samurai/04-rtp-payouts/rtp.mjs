// Stake Blue Samurai, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/blue-samurai/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { enumerate, inputsPerSymbol } from "../../../provably-fair/blue-samurai.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const table = read("payouts.json");

// The exact RTP. One rule could not be observed: whether a bonus round can start the special game. The RTP is
// computed with and without it, and Stake's stated RTP is compared with both.
const exact = enumerate();
const stated = Number((table.statedRtp.value / 100).toFixed(6));
writeFileSync(
  `${here}rtp-by-config.csv`,
  "specialGameFromBonusRounds,rtpRegularLines,rtpSpecialAfterRegular,rtpBonusLines,rtpSpecialAfterBonus,rtp\n" +
    [
      ["yes", exact.rtpRegularLines, exact.rtpSpecialAfterRegular, exact.rtpBonusLines, exact.rtpSpecialAfterBonus, exact.rtp],
      ["no", exact.rtpRegularLines, exact.rtpSpecialAfterRegular, exact.rtpBonusLines, 0, exact.rtpWithoutSpecialInBonus],
    ]
      .map((row) => row.join(","))
      .join("\n") +
    "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify(
    {
      inputsPerFloat: 2 ** 32,
      inputsPerSymbol: { outer: Object.fromEntries(inputsPerSymbol("outer")), inner: Object.fromEntries(inputsPerSymbol("inner")) },
      statedByStake: stated,
      rtpIfBonusRoundsCanStartTheSpecialGame: { rtp: exact.rtp, roundsToStated: Number(exact.rtp.toFixed(4)) === stated },
      rtpIfOnlyRegularRoundsCan: { rtp: exact.rtpWithoutSpecialInBonus, roundsToStated: Number(exact.rtpWithoutSpecialInBonus.toFixed(4)) === stated },
      ...exact,
    },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       RTP ${(exact.rtp * 100).toFixed(4)}% if bonus rounds can start the special game, ${(exact.rtpWithoutSpecialInBonus * 100).toFixed(4)}% if not (Stake states ${(stated * 100).toFixed(2)}%)`);

