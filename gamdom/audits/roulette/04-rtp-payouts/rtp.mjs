// Computes the exact chance and RTP of the three bets (red, black, green) and writes enumeration.json. Usage: node gamdom/audits/roulette/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { enumerate } from "../../../provably-fair/roulette.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const e = enumerate();
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify(e, null, 2) + "\n");
console.log(`enumeration       RTP red ${(e.rtp.red * 100).toFixed(4)}%, black ${(e.rtp.black * 100).toFixed(4)}%, green ${(e.rtp.green * 100).toFixed(4)}%`);
