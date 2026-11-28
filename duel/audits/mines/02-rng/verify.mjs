// Proves every Mines reference case: seed hash, the mine positions, mine hit or not, win or loss and payout. Run: node duel/audits/mines/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256OfBytes } from "../../../provably-fair/core.mjs";
import { mines, multiplier } from "../../../provably-fair/mines.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
let failures = 0;
const check = (id, what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
};
// Every case: the mines, whether a picked tile was a mine, win or loss as the record shows it, and from the balances
// the payout. A lost round sends no balance, so the stakes since the last balance are counted together.
const cases = read("02-rng/reference-cases.json");
let last = null;
let stakes = 0;
for (const c of cases) {
  const m = mines(c.serverSeed, c.clientSeed, c.nonce, c.minesCount);
  const e = c.expected;
  if (c.serverSeedHash) check(c.id, "hash", sha256OfBytes(c.serverSeed), c.serverSeedHash);
  if (e.mines) check(c.id, "mines", m, e.mines);
  if (!c.tiles) continue;
  let safe = 0;
  for (const t of c.tiles) {
    if (m.includes(t)) break;
    safe += 1;
  }
  const hit = safe < c.tiles.length;
  check(c.id, "hit a mine", hit, e.hitMine);
  check(c.id, "win on the record", !hit, e.payoutOnRecord !== "0.00");
  stakes += 1;
  if (e.balanceAfter) {
    if (last) {
      const stake = (Number(last.uncashoutable_balance) - Number(e.balanceAfter.uncashoutable_balance)) / stakes;
      const paid = Number(e.balanceAfter.cashoutable_balance) - Number(last.cashoutable_balance);
      check(c.id, "payout", (paid / stake).toFixed(6), (hit ? 0 : multiplier(c.minesCount, safe)).toFixed(6));
    }
    last = e.balanceAfter;
    stakes = 0;
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);
process.exit(failures ? 1 : 0);
