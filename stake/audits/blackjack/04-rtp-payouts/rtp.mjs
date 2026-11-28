// Stake Blackjack, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/blackjack/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { enumerate } from "../../../provably-fair/blackjack.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));

// The RTP when the player always makes the best decision, for both ways the dealer can treat a soft 17. The
// session did not show which one Stake uses. Standing on a soft 17 gives the RTP Stake states for the game.
let failures = 0;
const stated = Number((read("payouts.json").statedRtp.value / 100).toFixed(6));
const variants = [enumerate({ dealerHitsSoft17: false }), enumerate({ dealerHitsSoft17: true })];
writeFileSync(
  `${here}rtp-by-config.csv`,
  "dealerOnSoft17,rtpWithBestDecisions,houseEdge\n" + variants.map((v) => [v.dealerHitsSoft17 ? "hits" : "stands", v.rtp, v.houseEdge].join(",")).join("\n") + "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify({ cards: "unlimited decks: two to nine and the ace 1/13 each, ten-value cards 4/13", statedByStake: stated, dealerStandsOnSoft17: variants[0], dealerHitsSoft17: variants[1], matchesStated: Number(variants[0].rtp.toFixed(4)) === stated }, null, 2) + "\n",
);
if (Number(variants[0].rtp.toFixed(4)) !== stated) {
  failures += 1;
  console.log(`FAIL  the RTP with the best decisions is ${variants[0].rtp}, Stake states ${stated}`);
}
console.log(`enumeration       2 rule sets, RTP ${(variants[1].rtp * 100).toFixed(4)}% to ${(variants[0].rtp * 100).toFixed(4)}%`);

process.exit(failures ? 1 : 0);
