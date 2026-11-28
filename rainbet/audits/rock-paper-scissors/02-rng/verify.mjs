// Proves the seed commitment and reproduces every house hand, result, multiplier and payout of the session. Usage: node rainbet/audits/rock-paper-scissors/02-rng/verify.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { houseHand } from "../../../provably-fair/rock-paper-scissors.mjs";

const audit = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => JSON.parse(readFileSync(audit + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const { maxMultiplier } = read("04-rtp-payouts/multiplier-rule.json");

// After w wins the multiplier is 1.96 * 2^(w - 1), at most 10,000x. Exact in hundredths: 196 * 2^(w - 1).
const multiplier = (w) => (w === 0 ? 0 : Math.min((196 * 2 ** (w - 1)) / 100, maxMultiplier));
const beats = { R: "S", P: "R", S: "P" };
const outcome = (player, house) => (player === house ? "draw" : beats[player] === house ? "win" : "lose");

// Reference cases: the seed commitment, the house hand of every round (round 1 is the first hand of the bet), the
// result of every round, the multiplier the server sent for it (the one the round pays if won: 1.96 * 2^(wins before)),
// how the bet ended and the payout (bet times multiplier, not rounded to cents).
const cases = read("02-rng/reference-cases.json");
let failures = 0;
for (const c of cases) {
  const e = c.expected;
  const hands = e.houseHands.map((_, i) => houseHand(c.serverSeed, c.clientSeed, c.nonce, i + 1));
  const checks = [["house hands", hands, e.houseHands]];
  if (c.playerHands) {
    const results = c.playerHands.map((p, i) => outcome(p, hands[i]));
    let wins = 0;
    const mults = results.map((r) => { const m = multiplier(wins + 1); if (r === "win") wins += 1; return m; });
    const lost = results.includes("lose");
    const final = lost ? 0 : multiplier(wins);
    checks.push(["results", results, e.results], ["multipliers", mults, e.multipliers], ["ended", lost ? "lost" : "cashed out", e.ended], ["multiplier", final, e.multiplier], ["payout", Math.round(0.1 * final * 1e6) / 1e6, e.payout]);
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
