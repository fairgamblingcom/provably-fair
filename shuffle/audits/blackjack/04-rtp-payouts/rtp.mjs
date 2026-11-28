// Computes the exact RTP of every setting of Shuffle Blackjack and writes it next to this script. Run: node shuffle/audits/blackjack/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { enumerate, enumerateSideBets } from "../../../provably-fair/blackjack.mjs";

// Exact RTP of the main bet with the best decisions, for the rules of the client code and the open variants, and
// of the two side bets.
const variants = [];
for (const peek of [true, "ace", false]) for (const splitAcesOneCard of [false, true]) for (const doubleAfterSplit of [true, false]) variants.push(enumerate({ peek, splitAcesOneCard, doubleAfterSplit }));
const side = enumerateSideBets();
writeFileSync(new URL("rtp-by-config.csv", import.meta.url), "bet,peek,splitAcesOneCard,doubleAfterSplit,rtp\n" + variants.map((v) => ["main", v.peek, v.splitAcesOneCard, v.doubleAfterSplit, v.rtp].join(",")).join("\n") + `\nperfectPairs,,,,${side.perfectPairs}\ntwentyOnePlusThree,,,,${side.twentyOnePlusThree}\n`);
const code = variants.filter((v) => !v.splitAcesOneCard && v.doubleAfterSplit);
writeFileSync(new URL("enumeration.json", import.meta.url), JSON.stringify({ statedRtp: 0.9948, rulesOfTheClientCode: code.map((v) => ({ peek: v.peek, rtp: v.rtp })), allVariants: variants, sideBets: side }, null, 2) + "\n");
console.log(`enumeration       main bet ${(Math.min(...code.map((v) => v.rtp)) * 100).toFixed(4)}% to ${(Math.max(...code.map((v) => v.rtp)) * 100).toFixed(4)}% by the client code, Perfect Pairs ${(side.perfectPairs * 100).toFixed(4)}%, 21 + 3 ${(side.twentyOnePlusThree * 100).toFixed(4)}%`);
