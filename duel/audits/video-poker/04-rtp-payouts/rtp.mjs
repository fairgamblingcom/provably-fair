// Proves the exact Video Poker RTP with the best hold over all 2,598,960 first hands, with 9/6 Jacks or Better as a control, and writes enumeration.json. Run: node duel/audits/video-poker/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PAYS, optimalRtp } from "../../../provably-fair/video-poker.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));

// The control: the same code on the 9/6 Jacks or Better table must give its published 99.5439 %.
const table = Object.values(PAYS);
const duel = optimalRtp(table);
const nineSix = optimalRtp([800, 50, 25, 9, 6, 4, 3, 2, 1]);
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ payTable: PAYS, firstHands: 2598960, rtpWithBestPlay: duel, control: { payTable: "9/6 Jacks or Better, 800/50/25/9/6/4/3/2/1", rtpWithBestPlay: nineSix, published: 0.995439 } }, null, 2) + "\n");
console.log(`enumeration       RTP ${(duel * 100).toFixed(6)} % with the best play before the rakeback; control 9/6 Jacks or Better ${(nineSix * 100).toFixed(4)} %`);
