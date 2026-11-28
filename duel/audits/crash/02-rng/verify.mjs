// Proves the Crash session bets and payouts, the 0.1 % rakeback, the 5,013 rounds of Duel's history (hash, result, start time) and the drand values. Run: node duel/audits/crash/02-rng/verify.mjs
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { crashPoint } from "../../../provably-fair/crash.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const sha = (hex) => createHash("sha256").update(Buffer.from(hex, "hex")).digest("hex");
let failures = 0;
const check = (id, what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures += 1;
    console.log(`FAIL  ${id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
};

// The session: hash, the same seed and drand value in Duel's history, crash point, win or loss, payout, rakeback.
const history = read("02-rng/history-rounds.json").rounds;
const byId = new Map(history.map((r) => [r.id, r]));
const cases = read("02-rng/reference-cases.json");
const stake = Number(read("04-rtp-payouts/payouts.json").measured.balanceBeforeTheSession.uncashoutable_balance) - Number(cases[0].expected.balanceAfter.uncashoutable_balance);
for (const c of cases) {
  check(c.id, "hash", sha(c.serverSeed), c.serverSeedHashed);
  if (c.hashReadDuringTheCountdown) check(c.id, "hash read before the round", c.hashReadDuringTheCountdown, c.serverSeedHashed);
  const h = byId.get(c.round);
  if (h) {
    check(c.id, "same seed in the history", h.serverSeed, c.serverSeed);
    if (c.drandValue) check(c.id, "same drand value in the history", h.drandValue, c.drandValue);
  }
  if (!c.drandValue) continue;
  const m = crashPoint(c.serverSeed, c.drandValue);
  check(c.id, "crash point on the record", (Math.floor(m * 100) / 100).toFixed(2), c.expected.crashedAtOnRecord);
  check(c.id, "won", m >= c.cashOutAt, c.expected.won);
  if (c.expected.balanceAfterThePayout) {
    const paid = Number(c.expected.balanceAfterThePayout.cashoutable_balance) - Number(c.expected.balanceAfterTheStake.cashoutable_balance);
    check(c.id, "payout in USDT", paid.toFixed(10), (c.cashOutAt * stake).toFixed(10));
  }
}
const pool = read("04-rtp-payouts/payouts.json").measured;
const rakeback = (Number(pool.rakebackPoolAfter) - Number(pool.rakebackPoolBefore)) / (3 * stake);
check("session", "rakeback per stake", rakeback.toFixed(8), "0.00100000");
console.log(`session           ${cases.length} cases, rakeback ${(rakeback * 100).toFixed(4)} %, ${failures} failures`);

// Duel's history: every hash and result, each round starts at the time of its drand round (3 s per round since the
// genesis at 1692803367), each drand round used once, no gaps in the round ids.
let hashes = 0, results = 0, timing = 0, gaps = 0;
const drandSeen = new Set();
for (let i = 0; i < history.length; i++) {
  const r = history[i];
  if (sha(r.serverSeed) === r.serverSeedHashed) hashes += 1; else check(r.id, "hash", sha(r.serverSeed), r.serverSeedHashed);
  const m = crashPoint(r.serverSeed, r.drandValue);
  if (Math.round(m * 1e8) / 1e8 === r.multiplier || Math.abs(Math.round(m * 1e8) / 1e8 - r.multiplier) < 1e-9) results += 1; else check(r.id, "multiplier", m, r.multiplier);
  if (1692803367 + (r.drandRound - 1) * 3 === Date.parse(r.startedAt.replace(" ", "T") + "Z") / 1000) timing += 1; else check(r.id, "start at the drand time", r.startedAt, r.drandRound);
  if (drandSeen.has(r.drandRound)) check(r.id, "drand round used once", true, false);
  drandSeen.add(r.drandRound);
  if (i && r.id !== history[i - 1].id + 1) gaps += 1;
}
check("history", "no gaps in the round ids", gaps, 0);
console.log(`history           ${history.length} rounds ${history[0].id} to ${history.at(-1).id}: ${hashes} hashes, ${results} results, ${timing} start times match, ${failures} failures`);

// The drand value of a round is the signature drand published for it, and its SHA-256 is drand's randomness.
const beacons = read("02-rng/drand-sample.json").beacons;
let drandOk = 0;
for (const b of beacons) {
  const r = history.find((x) => x.drandRound === b.round);
  if (r && r.drandValue === b.signature && sha(b.signature) === b.randomness) drandOk += 1; else check(b.round, "drand", r?.drandValue, b.signature);
}
console.log(`drand             ${drandOk} of ${beacons.length} values are the signatures the drand network published for that round`);
process.exit(failures ? 1 : 0);
