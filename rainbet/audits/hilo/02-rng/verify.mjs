// Proves the seed commitment and reproduces every card, multiplier, offer and payout of the session. Usage: node rainbet/audits/hilo/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { hiloCard } from "../../../provably-fair/hilo.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const EDGE = "0.96";
const RANK = { A: 1, T: 10, J: 11, Q: 12, K: 13 };
const rankOf = (card) => RANK[card[0]] ?? Number(card[0]);

// The multiplier, as the server computes it: the fair factor 13 / d as a decimal with 20 places (rounded half up); on
// the first guess (multiplier 1) it is multiplied by 0.96; the exact product with the current multiplier is rounded half
// up to two decimals. The win chance shown is 100 / factor, rounded down to two decimals. (The game's page code turns the
// factor into a binary number first, which shows 2.66x instead of 2.67x for 1.23x times 13/6; the server sends 2.67x.)
const divisor = (card, action) => {
  const r = rankOf(card);
  if (action === "higher-same") return 14 - r;
  if (action === "lower-same") return r;
  if ((action === "higher" && r === 1) || (action === "lower" && r === 13)) return 12;
  if (action === "same" && (r === 1 || r === 13)) return 1;
  throw new Error(`no ${action} on ${card}`);
};
const actionsOn = (card) => (rankOf(card) === 1 ? ["higher", "same"] : rankOf(card) === 13 ? ["lower", "same"] : ["higher-same", "lower-same"]);
const factorString = (d) => { const q = ((13n * 10n ** 21n) / BigInt(d) + 5n) / 10n; return `${q / 10n ** 20n}.${String(q % 10n ** 20n).padStart(20, "0")}`; };
const decMul = (a, b) => {
  const [ai, af = ""] = a.split("."), [bi, bf = ""] = b.split(".");
  const s = (BigInt(ai + af) * BigInt(bi + bf)).toString().padStart(af.length + bf.length + 1, "0");
  const k = af.length + bf.length;
  return k ? `${s.slice(0, s.length - k)}.${s.slice(s.length - k)}` : s;
};
const halfUp2 = (x) => { const [i, f = ""] = x.split("."); let c = BigInt(i + (f + "00").slice(0, 2)); if ((f[2] ?? "0") >= "5") c += 1n; return Number(c) / 100; };
const multiplier = (d, previous) => {
  let r = factorString(d);
  if (previous === 1) r = decMul(r, EDGE);
  return halfUp2(decMul(r, String(previous)));
};
const winPercentage = (d) => Math.floor((10000 * d) / 13) / 100;
const wins = (card, action, next) => {
  const a = rankOf(card), b = rankOf(next);
  return action === "higher-same" ? b >= a : action === "lower-same" ? b <= a : action === "higher" ? b > a : action === "lower" ? b < a : b === a;
};

// Reference cases. Rounds 1 and on are drawn from the seeds; the start card is the one on the table before the bet.
// Checked: every card, how each guess ended, the multiplier after every entry, every pair of options the server offered
// (multiplier and win chance), the payout (bet times multiplier, not rounded to cents), and the verifier's cards.
const cases = read("02-rng/reference-cases.json");
let failures = 0;
for (const c of cases) {
  const e = c.expected;
  const checks = [];
  if (e.ranks) checks.push(["ranks", Array.from({ length: 8 }, (_, i) => hiloCard(c.serverSeed, c.clientSeed, c.nonce, i + 1)[0].replace("T", "10")), e.ranks]);
  if (e.cards) {
    const cards = c.actions.map((_, i) => hiloCard(c.serverSeed, c.clientSeed, c.nonce, i + 1).join(""));
    checks.push(["cards", cards, e.cards]);
    const table = [c.startCard, ...cards];
    const ms = [];
    let m = 1;
    c.actions.forEach((a, i) => {
      if (a !== "skip") m = wins(table[i], a, table[i + 1]) ? multiplier(divisor(table[i], a), m) : 0;
      ms.push(m);
    });
    checks.push(["multipliers", ms, e.multipliers]);
    for (const o of e.offers) {
      const card = table[o.afterEntries - 1];
      const prev = o.afterEntries === 1 ? 1 : ms[o.afterEntries - 2];
      checks.push([`offers after ${o.afterEntries}`, actionsOn(card).map((a) => ({ action: a, win_percentage: winPercentage(divisor(card, a)), multiplier: multiplier(divisor(card, a), prev) })), o.options]);
    }
    const final = ms.at(-1);
    checks.push(["ended", final === 0 ? "lost" : "cashed out", e.ended], ["payout", Math.round(0.1 * final * 1e6) / 1e6, e.payout], ["multiplier", final, e.multiplier]);
  }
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
