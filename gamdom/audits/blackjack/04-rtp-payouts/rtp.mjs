// Computes the exact RTP of the best play for every rule variant and writes enumeration.json. Usage: node gamdom/audits/blackjack/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { enumerate, valueChances } from "../../../provably-fair/blackjack.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
// Every combination of dealer peek, split aces get one card and double after split; the rules seen in the game are
// split aces one card and double after split, with each peek variant.
const variants = [];
for (const peek of [true, "ace", false]) for (const splitAcesOneCard of [true, false]) for (const doubleAfterSplit of [true, false]) variants.push(enumerate({ peek, splitAcesOneCard, doubleAfterSplit }));
const observed = variants.filter((v) => v.splitAcesOneCard && v.doubleAfterSplit);
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ valueChances: valueChances(), observedRules: observed, allVariants: variants }, null, 2) + "\n");
console.log(`enumeration       best play with the rules seen: ${observed.map((v) => `${v.peek} ${(v.rtp * 100).toFixed(4)}%`).join(", ")}`);
