// Proves the seed commitment and reproduces every mole hole, multiplier and payout of the session. Usage: node rainbet/audits/moles/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { moleHoles } from "../../../provably-fair/moles.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const CAP = 1_000_000;

// The multiplier after round r with k moles: min((7/k)^(r-1) * 7 * 0.96 / k, 1,000,000), rounded down to two
// decimals. Exact in integers: floor(96 * 7^r / k^r) hundredths.
const uncapped = (k, r) => (96n * 7n ** BigInt(r)) / BigInt(k) ** BigInt(r);
const multiplier = (k, r) => { const c = uncapped(k, r); return c > BigInt(CAP) * 100n ? CAP : Number(c) / 100; };

// Reference cases: the seed commitment, the mole holes of all nine rounds the server revealed (in the order sent),
// win or loss of every pick, the multiplier after every round won, how the round ended and the payout (bet times
// multiplier, not rounded to cents).
const cases = read("02-rng/reference-cases.json");
let failures = 0;
for (const c of cases) {
  const e = c.expected;
  const holes = e.moleIndexes.map((_, i) => moleHoles(c.serverSeed, c.clientSeed, c.nonce, i + 1, c.moles));
  if (!c.picks) {
    if (!same(holes, e.moleIndexes)) { failures += 1; console.log(`FAIL  ${c.id} mole holes: got ${JSON.stringify(holes)}, want ${JSON.stringify(e.moleIndexes)}`); }
    continue;
  }
  const wins = c.picks.map((p, i) => holes[i].includes(p));
  const lost = wins.includes(false);
  const won = lost ? wins.indexOf(false) : wins.length;
  const mults = wins.map((w, i) => (w ? multiplier(c.moles, i + 1) : 0));
  const final = lost ? 0 : multiplier(c.moles, won);
  const checks = [["mole holes", holes, e.moleIndexes], ["round wins", wins, e.roundWins], ["multipliers", mults, e.multipliers], ["ended", lost ? "lost" : "cashed out", e.ended], ["multiplier", final, e.multiplier], ["payout", Math.round(0.1 * final * 1e6) / 1e6, e.payout]];
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);

if (failures) process.exit(1);
