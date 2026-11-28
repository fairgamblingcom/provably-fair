// Computes the exact chance and RTP of the fixed bets and writes enumeration.json. Usage: node gamdom/audits/hilo/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { enumerate } from "../../../provably-fair/hilo.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const e = enumerate();
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify(e, null, 2) + "\n");
console.log(`enumeration       ${Object.entries(e).map(([k, v]) => `${k} ${(v.rtp * 100).toFixed(4)}%`).join(", ")}`);
