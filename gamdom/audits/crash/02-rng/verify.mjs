// Reproduces every round on file from its hash, walks the hash chain between them and back to the value Gamdom published. Usage: node gamdom/audits/crash/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { previousHash, result, stepsBack } from "../../../provably-fair/crash.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const cases = JSON.parse(readFileSync(`${audit}02-rng/reference-cases.json`, "utf8"));
let failures = 0;
const fail = (what) => {
  failures += 1;
  console.log(`FAIL  ${what}`);
};
const bets = cases.filter((c) => c.bet);
for (const c of bets) {
  const r = result(c.hash);
  if (r.multiplier !== c.expected.multiplier) fail(`${c.id}: computes ${r.multiplier}, the game showed ${c.expected.multiplier}`);
  if ((r.multiplier >= c.bet.cashOutAt ? c.bet.cashOutAt : 0) !== c.expected.paidMultiplier) fail(`${c.id}: paid`);
}
// The hash of a round is the SHA-256 of the hash of the round after it, so a later round reaches an earlier one in
// exactly as many steps as there are games between them.
const chain = [];
for (let i = 1; i < bets.length; i++) {
  const s = stepsBack(bets[i].hash, bets[i - 1].hash);
  if (s !== bets[i].game - bets[i - 1].game) fail(`${bets[i].id}: ${s} steps for ${bets[i].game - bets[i - 1].game} games`);
  chain.push(`${bets[i - 1].game} to ${bets[i].game}: ${s}`);
}
const end = cases.find((c) => c.id === "published-chain-end");
let h = end.from;
let steps = 0;
while (h !== end.expected.publishedValue && steps < 20_000_000) {
  h = previousHash(h);
  steps += 1;
}
if (steps !== end.expected.steps) fail(`published chain end: ${steps} steps`);
console.log(`reference cases   ${bets.length} rounds, ${failures} failures; chain ${chain.join(", ")}; to the published value ${steps} steps`);
process.exit(failures ? 1 : 0);
