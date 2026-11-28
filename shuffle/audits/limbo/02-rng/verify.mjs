// Proves that every reference case of Shuffle Limbo reproduces, the seed commitment included. Run: node shuffle/audits/limbo/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { rawSince20261126Exact, result, resultSince20261126, roundDown2, statedChance, wins } from "../../../provably-fair/limbo.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
// The result of the formula as an exact fraction, 99 × 2^32 / (100 × (k + 256)) for the float k / 2^32, in units of
// 10^-20. Shuffle's server sends the result with 20 decimals.
const exactUnits = (bytes) => {
  const k = BigInt(bytes[0] * 2 ** 24 + bytes[1] * 2 ** 16 + bytes[2] * 2 ** 8 + bytes[3]);
  return (99n * 2n ** 32n * 10n ** 20n) / (100n * (k + 256n));
};
const units = (text) => {
  const [whole, decimals] = text.split(".");
  return BigInt(whole + decimals.padEnd(20, "0"));
};

// Every reference case must reproduce: the float where the source states it, the result, the seed commitment, and
// for the bets of the session the raw HMAC value and the result with 20 decimals Shuffle sent (it must agree with the
// exact fraction to 18 decimals), the result and the target on the bet record, win or loss, the multiplier paid, the
// payout, the change of the balance and the chance the game stated for the target.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const r = result(c.serverSeed, c.clientSeed, c.nonce);
  const e = c.expected;
  const checks = [["result", r.multiplier, e.multiplier]];
  if (e.float !== undefined) checks.push(["float", r.float, e.float]);
  if (e.digest) checks.push(["digest", r.digestHex, e.digest]);
  if (e.resultInVerifier !== undefined) checks.push(["result in the verifier", r.multiplier, e.resultInVerifier]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.amount) {
    const difference = exactUnits(r.bytes) - units(e.raw);
    const won = wins(r.multiplier, c.bet);
    const payout = won ? Number((c.amount * c.bet.target).toFixed(8)) : 0;
    checks.push(["result with 20 decimals, agreement to 18", difference > -100n && difference < 100n, true], ["result with 20 decimals, cut off", roundDown2(Number(e.raw)), r.multiplier]);
    checks.push(["result on the record", r.multiplier, e.resultOnRecord], ["target on the record", c.bet.target, e.targetOnRecord], ["win", won, e.win]);
    checks.push(["multiplier paid", won ? c.bet.target : 0, e.multiplierPaid], ["multiplier on the record", (won ? c.bet.target : 0).toFixed(2), e.multiplierOnRecord.toFixed(2)]);
    checks.push(["payout", payout, e.payout], ["payout sent", payout, e.payoutSent], ["balance change", Number((payout - c.amount).toFixed(8)), e.balanceChange]);
    checks.push(["chance shown", statedChance(c.bet).toFixed(8), e.chanceShown]);
  }
  for (const [what, got, want] of checks) {
    if (String(got) !== String(want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${got}, want ${want}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);

// The recheck of 2026-11-26: five bets of 0 and 14 inputs of Shuffle's verifier, against the new formula.
const recheck = read("recheck-2026-11-26.json");
let recheckFailures = 0;
for (const b of recheck.bets) {
  const k = parseInt(b.resultRaw.slice(0, 8), 16);
  const exact = rawSince20261126Exact(k);
  // Shuffle rounds the 20th decimal, the exact value here is cut off: they may differ by one in the last place.
  const diff = BigInt(b.resultValue.replace(".", "").padEnd(exact.length - 1, "0")) - BigInt(exact.replace(".", ""));
  if (diff < 0n || diff > 1n) { recheckFailures += 1; console.log(`FAIL  recheck bet ${b.bet}: server ${b.resultValue}, formula ${exact}`); }
  if (roundDown2(Number(b.resultValue)).toFixed(2) !== b.resultShown) { recheckFailures += 1; console.log(`FAIL  recheck bet ${b.bet}: shown ${b.resultShown}`); }
  if ((Number(b.resultValue) >= Number(b.target)) !== (b.multiplier > 0)) { recheckFailures += 1; console.log(`FAIL  recheck bet ${b.bet}: win or loss`); }
}
for (const v of recheck.verifier) {
  const got = `${resultSince20261126(v.serverSeed, v.clientSeed, v.nonce).multiplier.toFixed(2)}x`;
  if (got !== v.shown) { recheckFailures += 1; console.log(`FAIL  recheck verifier nonce ${v.nonce}: got ${got}, shown ${v.shown}`); }
  if (v.shownOn20261122 && `${result(v.serverSeed, v.clientSeed, v.nonce).multiplier.toFixed(2)}x` !== v.shownOn20261122) { recheckFailures += 1; console.log(`FAIL  recheck verifier nonce ${v.nonce}: old formula`); }
}
failures += recheckFailures;
console.log(`recheck 2026-11-26 ${recheck.bets.length} bets of 0 and ${recheck.verifier.length} verifier inputs follow 0.99 x 2^32 / (k + 1), ${recheckFailures} failures`);

process.exit(failures ? 1 : 0);
