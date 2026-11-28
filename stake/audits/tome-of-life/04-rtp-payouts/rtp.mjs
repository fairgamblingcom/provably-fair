// Stake Tome of Life, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/tome-of-life/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { LINES, PAYS, allStops, enumerate } from "../../../provably-fair/tome-of-life.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const table = read("payouts.json");

// The exact RTP for every number of lines, with every reel stop weighted by the number of floats that give it,
// and a count over all 33,210,000 combinations of stops for the bet on 20 lines. The RTP is computed by the rules
// the game states. One of them, that five wilds are not tripled in a bonus round, could not be observed, so the RTP
// without this exception is computed too. Stake's stated RTP is compared with both.
const exact = LINES.map((_, i) => enumerate({ lines: i + 1 }));
const stated = Number((table.statedRtp.value / 100).toFixed(6));
const range = (key) => ({ min: Math.min(...exact.map((e) => e[key])), max: Math.max(...exact.map((e) => e[key])) });
const byRules = range("rtp");
const allTripled = range("rtpIfFiveWildsWereTripledToo");
const roundsTo = (r) => Number(r.min.toFixed(4)) === stated && Number(r.max.toFixed(4)) === stated;
writeFileSync(
  `${here}rtp-by-config.csv`,
  "lines,rtpLines,rtpScatters,rtpPaidSpin,rtpFreeSpins,rtp,rtpIfFiveWildsWereTripledToo\n" + exact.map((e) => [e.lines, e.rtpLines, e.rtpScatters, e.rtpPaidSpin, e.rtpFreeSpins, e.rtp, e.rtpIfFiveWildsWereTripledToo].join(",")).join("\n") + "\n",
);
const twenty = exact[19];
const counted = allStops({ lines: 20 });
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify(
    {
      configs: exact.length,
      inputsPerFloat: 2 ** 32,
      statedByStake: stated,
      rtpByTheRulesOfTheGame: { ...byRules, roundsToStated: roundsTo(byRules) },
      rtpIfFiveWildsWereTripledToo: { ...allTripled, roundsToStated: roundsTo(allTripled) },
      twentyLines: twenty,
      allCombinationsOfStops: counted,
      highestMultiplier: {
        paidSpinOn20Lines: counted.highest.multiplier,
        fiveWildsOnOneLineInBetsPerLine: PAYS.wild[5],
        note: "Five wilds on a line pay 10,000 bets per line. On 20 lines that is 500 total bets, on one line 10,000.",
      },
    },
    null,
    2,
  ) + "\n",
);
console.log(
  `enumeration       ${exact.length} numbers of lines, RTP ${(byRules.min * 100).toFixed(4)}% by the rules of the game, ${(allTripled.min * 100).toFixed(4)}% if five wilds were tripled too (Stake states ${(stated * 100).toFixed(2)}%)${twenty.rtpBoughtBonus ? `, bought bonus ${(twenty.rtpBoughtBonus * 100).toFixed(4)}%` : ""}`,
);

