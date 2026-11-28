// Computes the exact RTP of all 27 tables and writes rtp-by-config.csv and enumeration.json. Usage: node gamdom/audits/plinko/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { enumerate } from "../../../provably-fair/plinko.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
// rtp uses the exact bucket chances of the game; rtpOfAFairBoard uses the binomial chances of a fair board.
const all = [];
for (const risk of ["low", "medium", "high"]) for (let rows = 8; rows <= 16; rows++) all.push(enumerate(risk, rows));
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "risk,rows,rtp,rtpOfAFairBoard,maxMultiplier\n" + all.map((e) => [e.risk, e.rows, e.rtp, e.rtpBinomial, e.maxMultiplier].join(",")).join("\n") + "\n");
const lo = all.reduce((a, b) => (b.rtp < a.rtp ? b : a));
const hi = all.reduce((a, b) => (b.rtp > a.rtp ? b : a));
writeFileSync(
  `${audit}04-rtp-payouts/enumeration.json`,
  JSON.stringify({ tables: all.length, minRtp: { risk: lo.risk, rows: lo.rows, rtp: lo.rtp }, maxRtp: { risk: hi.risk, rows: hi.rows, rtp: hi.rtp }, perTable: all.map(({ risk, rows, rtp, rtpBinomial, chances }) => ({ risk, rows, rtp, rtpOfAFairBoard: rtpBinomial, chances })) }, null, 2) + "\n",
);
console.log(`enumeration       27 tables, RTP ${(lo.rtp * 100).toFixed(4)}% (${lo.risk} ${lo.rows}) to ${(hi.rtp * 100).toFixed(4)}% (${hi.risk} ${hi.rows})`);
