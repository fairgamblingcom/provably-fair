// Computes the exact RTP over all 2^32 inputs for every target; writes enumeration.json and rtp-by-config.csv. Usage: node rainbet/audits/limbo/04-rtp-payouts/rtp.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { UINT32 } from "../../../provably-fair/core.mjs";
import { enumerate } from "../../../provably-fair/limbo.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));

// Exact RTP over all 2^32 inputs, for the listed targets and for every target from 1.01 to 100,000.
const { configurations } = read("04-rtp-payouts/payouts.json");
const exact = configurations.map(enumerate);
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "target,winningInputs,chance,rtp\n" + exact.map((e) => [e.target, e.winningInputs, e.chance, e.rtp].join(",")).join("\n") + "\n");
let lowest = { rtp: 1 }, highest = { rtp: 0 };
for (let t = 101; t <= 10_000_000; t++) {
  const e = enumerate({ target: t / 100 });
  if (e.rtp < lowest.rtp) lowest = e;
  if (e.rtp > highest.rtp) highest = e;
}
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ inputs: UINT32, targets: 9_999_900, minRtp: lowest.rtp, lowest: lowest.target, maxRtp: highest.rtp, highest: highest.target, listed: exact }, null, 2) + "\n");
console.log(`enumeration       2^32 inputs, 9,999,900 targets, RTP ${(lowest.rtp * 100).toFixed(4)}% (at ${lowest.target}x) to ${(highest.rtp * 100).toFixed(4)}%`);
