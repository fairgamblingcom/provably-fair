// Proves the exact house edge of the Blackjack rules (best play) and the RTP of both side bets, and writes enumeration.json. Run: node duel/audits/blackjack/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expectedValue } from "../../../provably-fair/blackjack.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));

const perUp = {};
const withDas = expectedValue({ das: true, perUp });
const withoutDas = expectedValue({ das: false });
// Perfect Pairs: Perfect Pair 1/52 at 27x, Colored Pair 1/52 at 11x, Mixed Pair 2/52 at 7x (total returns).
const pp = (27 * 1 + 11 * 1 + 7 * 2) / 52;
// 21 + 3 over all 52³ ordered three-card draws: count each hand class, then solve for the Suited Trips pay that makes 100 %.
const ways = 52 ** 3;
const suitedTrips = 52, straightFlush = 12 * 6 * 4, trips = 13 * 60, straight = 12 * 6 * 60, flush = 4 * 13 ** 3 - suitedTrips - straightFlush;
const rest = straightFlush * 53 + trips * 32 + straight * 12 + flush * 5;
const suitedTripsForFull = (ways - rest) / suitedTrips;
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({
  mainBet: {
    rules: "infinite deck, dealer stands on all 17, dealer peeks for blackjack, blackjack pays 3:2, double on any first two cards, one split, split aces get one card, best play, no insurance",
    houseEdgeWithDoubleAfterSplit: -withDas,
    houseEdgeWithoutDoubleAfterSplit: -withoutDas,
    expectedValueByDealerUpCard: perUp,
  },
  sideBets: {
    perfectPairs: { payouts: "Perfect Pair 27x, Colored Pair 11x, Mixed Pair 7x, as total return", chances: "1/52, 1/52, 2/52", rtp: pp },
    twentyOnePlusThree: { payouts: "Suited Trips ~121x, Straight Flush 53x, Three of a Kind 32x, Straight 12x, Flush 5x, as total return", outcomesOf52Cubed: { suitedTrips, straightFlush, trips, straight, flush }, suitedTripsMultiplierForRtp100: suitedTripsForFull, rtpWith121: (rest + suitedTrips * 121) / ways },
  },
}, null, 2) + "\n");
console.log(`enumeration       house edge ${(-withDas * 100).toFixed(4)} % with double after split, ${(-withoutDas * 100).toFixed(4)} % without; Perfect Pairs RTP ${(pp * 100).toFixed(4)} %; 21 + 3 is 100 % at ${suitedTripsForFull.toFixed(4)}x`);
