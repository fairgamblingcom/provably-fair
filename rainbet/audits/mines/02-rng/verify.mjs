// Proves the seed commitment and reproduces every mine placement and multiplier of the session. Usage: node rainbet/audits/mines/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { mines } from "../../../provably-fair/mines.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const EDGE = 0.96;
const C = (n, k) => { let r = 1n; for (let i = 1n; i <= BigInt(k); i++) r = (r * (BigInt(n) - BigInt(k) + i)) / i; return r; };
// The multiplier after k safe tiles: 0.96 × C(n, k) / C(n − m, k).
const multiplier = (n, m, k) => (EDGE * Number(C(n, k))) / Number(C(n - m, k));

// Reference cases: the seed commitment, the mine tiles, and win or loss with the multiplier of the round.
const cases = read("02-rng/reference-cases.json");
let failures = 0;
for (const c of cases) {
  const placed = mines(c.serverSeed, c.clientSeed, c.nonce, c.grid, c.mines);
  const e = c.expected;
  const checks = [];
  if (e.mines) checks.push(["mines", placed, e.mines]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    let k = 0, lost = false;
    for (const t of c.bet.picks) { if (placed.includes(t)) { lost = true; break; } k += 1; }
    checks.push(["win", !lost, e.win]);
    if (e.multiplierShown !== undefined) checks.push(["multiplier", lost ? 0 : Math.round(multiplier(c.grid, c.mines, k) * 100) / 100, e.multiplierShown]);
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);

if (failures) process.exit(1);
