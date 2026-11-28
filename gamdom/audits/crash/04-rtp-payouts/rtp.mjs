// Computes the exact chance and RTP of a range of cash-out targets and writes enumeration.json. Usage: node gamdom/audits/crash/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chanceToReach } from "../../../provably-fair/crash.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
// RTP of a target x = chance that the round reaches x, times x.
const targets = [1.01, 1.1, 1.5, 2, 5, 10, 100, 1000, 10000, 100000, 1000000];
const rows = targets.map((x) => ({ target: x, chance: chanceToReach(x), rtp: chanceToReach(x) * x }));
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ instantCrash: "1 in 100 digests", rows }, null, 2) + "\n");
console.log(`enumeration       RTP ${rows.map((r) => (r.rtp * 100).toFixed(4)).join(" / ")}% at ${targets.join(", ")}`);
