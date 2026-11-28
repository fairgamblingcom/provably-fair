// Proves the exact chance and RTP of Crash cash-out targets from the 2^32 possible values and writes enumeration.json. Run: node duel/audits/crash/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { reach } from "../../../provably-fair/crash.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));

// A cash-out at t wins when the crash point is at least t, so RTP(t) = t × reach(t).
const targets = [1.01, 1.1, 1.5, 2, 3, 10, 100, 1000, 10000].map((t) => ({ target: t, chance: reach(t), rtp: t * reach(t) }));
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ rule: "a cash-out at t wins when the crash point is at least t; chance = share of the 2^32 values whose result reaches t", targets, instantCrash: reach(1) - reach(1.0000001) }, null, 2) + "\n");
console.log(`enumeration       RTP ${(Math.min(...targets.map((t) => t.rtp)) * 100).toFixed(4)} % to ${(Math.max(...targets.map((t) => t.rtp)) * 100).toFixed(4)} % for every target`);
