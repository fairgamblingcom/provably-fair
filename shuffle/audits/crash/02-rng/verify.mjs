// Proves that every round of Shuffle Crash on file reproduces and that all of them lie on one hash chain. Run: node shuffle/audits/crash/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { previousHash, result } from "../../../provably-fair/crash.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));

// Every round with a bet must reproduce its multiplier, payout and balance. Where the source states the hash of the
// round before, it must be the SHA-256 of the hash.
const cases = read("reference-cases.json");
let failures = 0;
const fail = (what) => {
  failures += 1;
  console.log(`FAIL  ${what}`);
};
const stepsBack = (later, earlier, limit = 10_000_000) => {
  let hash = later;
  for (let i = 0; i <= limit; i++, hash = previousHash(hash)) if (hash === earlier) return i;
  return null;
};
const bets = cases.filter((c) => c.bet);
for (const c of cases) {
  if (c.expected.previousHash && previousHash(c.hash) !== c.expected.previousHash) fail(`${c.id}: SHA-256 of the hash`);
  if (!c.bet) continue;
  const r = result(c.hash, { seed: c.seed });
  if (r.multiplier !== c.expected.multiplier) fail(`${c.id}: the round computes to ${r.multiplier}, the record shows ${c.expected.multiplier}`);
  // A bet at t wins t when the round reaches t. Shuffle keeps more than eight decimals in the balance, so the shown
  // balances may differ from the payout by one in the last decimal.
  const paid = r.multiplier >= c.bet.cashOutAt ? c.bet.cashOutAt : 0;
  if (Number((c.bet.amount * paid).toFixed(8)) !== c.expected.payout) fail(`${c.id}: payout`);
  const change = Number(c.expected.balanceAfter) - Number(c.expected.balanceBefore);
  if (Math.abs(change - (paid - 1) * c.bet.amount) > 1.5e-8) fail(`${c.id}: balance`);
}
// Every later round must lead back to the round before it through SHA-256 of its hash, one step per game.
const chain = [];
for (let i = 1; i < bets.length; i++) {
  const steps = stepsBack(bets[i].hash, bets[i - 1].hash);
  if (steps === null) fail(`${bets[i].id}: its hash does not lead back to ${bets[i - 1].id}`);
  else if (steps !== bets[i].game - bets[i - 1].game) fail(`${bets[i].id}: ${steps} steps for ${bets[i].game - bets[i - 1].game} games`);
  chain.push(`${bets[i - 1].id} to ${bets[i].id}: ${steps} games`);
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures; chain ${chain.join(", ")}`);

process.exit(failures ? 1 : 0);
