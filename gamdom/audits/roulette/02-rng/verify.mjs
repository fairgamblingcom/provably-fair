// Reproduces every round on file from its hash, walks the chain between the bets and back to the value Gamdom published. Usage: node gamdom/audits/roulette/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { previousHash, result } from "../../../provably-fair/roulette.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const cases = JSON.parse(readFileSync(`${audit}02-rng/reference-cases.json`, "utf8"));
let failures = 0;
const fail = (what) => {
  failures += 1;
  console.log(`FAIL  ${what}`);
};
for (const c of cases) {
  if (c.bet) {
    const r = result(c.hash);
    if (r.color !== c.expected.color) fail(`${c.id}: ${r.color}`);
    if ((r.color === c.bet.color ? 1 : 0) !== (c.expected.payout > 0 ? 1 : 0)) fail(`${c.id}: payout`);
  }
  if (c.expected.colorsBackToGame12403507) {
    let h = c.hash;
    const got = [];
    for (let i = 0; i < c.expected.colorsBackToGame12403507.length; i++, h = previousHash(h)) got.push(result(h).color);
    if (JSON.stringify(got) !== JSON.stringify(c.expected.colorsBackToGame12403507)) fail(`${c.id}: colours ${got.join(" ")}`);
  }
  if (c.id === "published-chain-end") {
    let h = c.from;
    let s = 0;
    while (h !== c.expected.publishedValue && s < 20_000_000) (h = previousHash(h)), (s += 1);
    if (s !== c.expected.steps) fail(`published chain end: ${s} steps`);
  }
}
// A later bet's hash reaches an earlier bet's hash in exactly as many SHA-256 steps as there are games between them.
const bets = cases.filter((c) => c.bet).sort((a, b) => a.game - b.game);
const chain = [];
for (let i = 1; i < bets.length; i++) {
  let h = bets[i].hash;
  let s = 0;
  while (h !== bets[i - 1].hash && s < 1_000_000) (h = previousHash(h)), (s += 1);
  if (s !== bets[i].game - bets[i - 1].game) fail(`${bets[i].id}: ${s} steps back to ${bets[i - 1].id}`);
  chain.push(`${bets[i - 1].game} to ${bets[i].game}: ${s}`);
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures${chain.length ? `; chain ${chain.join(", ")}` : ""}`);
process.exit(failures ? 1 : 0);
