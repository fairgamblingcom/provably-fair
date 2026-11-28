// Stake Crash, step 1 of 3: every round on file reproduces from its hash, and all rounds lie on one chain. Run: node stake/audits/crash/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { result, stepsBack } from "../../../provably-fair/crash.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Every round on file must reproduce: the multiplier from its hash and the salt, the payout of the bet and the change
// of the balance.
const cases = JSON.parse(readFileSync(`${here}reference-cases.json`, "utf8"));
let failures = 0;
const fail = (what) => {
  failures += 1;
  console.log(`FAIL  ${what}`);
};
for (const c of cases) {
  const r = result(c.hash, { seed: c.seed });
  if (r.multiplier !== c.expected.multiplier) fail(`${c.id}: the round computes to ${r.multiplier}, the record shows ${c.expected.multiplier}`);
  // A bet with a cash-out at t wins t when the round reaches t.
  const won = r.multiplier >= c.bet.cashOutAt;
  if ((won ? c.bet.cashOutAt : 0) !== c.expected.paidMultiplier) fail(`${c.id}: paid ${c.expected.paidMultiplier}`);
  if (Number((c.bet.amount * (won ? c.bet.cashOutAt : 0)).toFixed(8)) !== c.expected.payout) fail(`${c.id}: payout`);
  if (Number((Number(c.expected.balanceAfter) - Number(c.expected.balanceBefore)).toFixed(8)) !== Number(((won ? c.bet.cashOutAt : 0) * c.bet.amount - c.bet.amount).toFixed(8))) fail(`${c.id}: balance`);
}
// Every later round must lead back to the round before it through SHA-256 of its hash.
const chain = [];
for (let i = 1; i < cases.length; i++) {
  const steps = stepsBack(cases[i].hash, cases[i - 1].hash);
  if (steps === null) fail(`${cases[i].id}: its hash does not lead back to ${cases[i - 1].id}`);
  chain.push(`${cases[i - 1].id} to ${cases[i].id}: ${steps} rounds`);
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures${chain.length ? `; chain ${chain.join(", ")}` : ""}`);

process.exit(failures ? 1 : 0);
