// Proves the 18 Castle Roulette bets and payouts, every finished round of Duel's list (hash, roll) and the drand values. Run: node duel/audits/castle-roulette/02-rng/verify.mjs
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { multiplierOf, roll } from "../../../provably-fair/castle-roulette.mjs";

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

// The session: hash, roll, the round in Duel's list, every bet's record, stake and payout from the balances.
const history = read("02-rng/history-rounds.json").rounds;
const byId = new Map(history.map((r) => [r.id, r]));
const cases = read("02-rng/reference-cases.json");
const measured = read("04-rtp-payouts/payouts.json").measured;
const stake = Number(measured.stakePerBet);
let bets = 0;
let previous = null;
for (const c of cases) {
  check(c.id, "hash", sha(c.serverSeed), c.serverSeedHashed);
  const r = roll(c.serverSeed, c.drandValue);
  check(c.id, "roll", r, c.expected.roll);
  const h = byId.get(c.round);
  if (h) check(c.id, "same round in Duel's list", [h.serverSeed, h.drandValue, h.roll], [c.serverSeed, c.drandValue, r]);
  if (!c.bets) continue;
  for (const b of c.bets) {
    bets += 1;
    check(b.bet, "roll and sector on the record", b.recordShows.split(" ").slice(0, 3).join(" "), `Roll ${r} ${multiplierOf(r)}X`);
    check(b.bet, "bet multiplier on the record", b.recordShows.split(" ").at(-1), `${b.sector === multiplierOf(r) ? b.sector : 0}x`);
    if (previous) check(b.bet, "stake taken", (Number(previous.uncashoutable_balance) - Number(b.afterTheStake.uncashoutable_balance)).toFixed(12), stake.toFixed(12));
    previous = b.afterTheStake;
  }
  const last = c.bets.at(-1).afterTheStake;
  const paid = Number(c.expected.balanceAfterThePayout.cashoutable_balance) - Number(last.cashoutable_balance);
  check(c.id, "payout in USDT", paid.toFixed(12), (multiplierOf(r) * stake).toFixed(12));
  check(c.id, "stake kept", c.expected.balanceAfterThePayout.uncashoutable_balance, last.uncashoutable_balance);
  previous = c.expected.balanceAfterThePayout;
}
check("session", "rakeback pool", measured.rakebackPoolAfterRound3, measured.rakebackPoolBefore);
console.log(`session           ${cases.length} rounds, ${bets} bets, stake ${stake.toFixed(10)} USDT, rakeback pool unchanged, ${failures} failures`);

// Duel's list of finished rounds: every hash and roll, no gaps, each drand round used once and 10 after the one before.
let hashes = 0, results = 0, gaps = 0, steps = 0;
const drandSeen = new Set();
for (let i = 0; i < history.length; i++) {
  const r = history[i];
  if (sha(r.serverSeed) === r.serverSeedHashed) hashes += 1; else check(r.id, "hash", sha(r.serverSeed), r.serverSeedHashed);
  if (roll(r.serverSeed, r.drandValue) === r.roll) results += 1; else check(r.id, "roll", roll(r.serverSeed, r.drandValue), r.roll);
  if (drandSeen.has(r.drandRound)) check(r.id, "drand round used once", true, false);
  drandSeen.add(r.drandRound);
  if (i && r.id !== history[i - 1].id + 1) gaps += 1;
  if (i && r.drandRound - history[i - 1].drandRound === 10) steps += 1;
}
check("history", "no gaps in the round ids", gaps, 0);
check("history", "every round 10 drand rounds after the one before", steps, history.length - 1);
console.log(`history           ${history.length} rounds ${history[0].id} to ${history.at(-1).id}: ${hashes} hashes, ${results} results match, each round uses the drand round 10 after the one before (30 seconds), ${failures} failures`);

// The drand value of a round is the signature drand published for it, and its SHA-256 is drand's randomness.
const beacons = read("02-rng/drand-sample.json").beacons;
let drandOk = 0;
for (const b of beacons) {
  const r = history.find((x) => x.drandRound === b.round);
  if (r && r.drandValue === b.signature && sha(b.signature) === b.randomness) drandOk += 1; else check(b.round, "drand", r?.drandValue, b.signature);
}
console.log(`drand             ${drandOk} of ${beacons.length} values are the signatures the drand network published for that round`);
process.exit(failures ? 1 : 0);
