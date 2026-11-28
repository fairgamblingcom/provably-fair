# Duel Crash

Status: audited. The commitments, the results, the drand values, the start times, the payouts and the rakeback are checked on three bets and on 5,013 finished rounds.

## The Game

A shared round for all players: the multiplier rises from 1.00× until it crashes. A bet with a cash-out target wins the target times the stake if the round reaches it. The lowest stake is 0.01.

## How a Result Is Computed

1. Every round has its own server seed. Duel shows the SHA-256 of its bytes during the countdown and while the round runs, and reveals the seed after the round.
2. When the round starts, after the bets close, Duel takes the drand beacon of the drand quicknet chain published at that second. drand is a public source of randomness run by independent organisations; nobody knows a beacon before it is published.
3. The drand value (the BLS signature of the beacon, 48 bytes) is read as UTF-8 text, and `digest = HMAC-SHA256(key = serverSeed read as hex bytes, message = "<that text>:0")`.
4. With `value` the first 8 hex characters (32 bits): `result = max(1, 2³² / (value + 1) × 0.999)`.
5. A bet wins when the result is at least its cash-out target and pays the target times the stake, not rounded.

Code: [crash.mjs](../../provably-fair/crash.mjs). Specification: [Duel's verifier code](../../docs/provably-fair-2026-11-24.md), section "Crash", for steps 3 and 4. Steps 1, 2 and 5 are read from the game, the history and the balance.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The Fairness panel of one round while it runs and after it | Passed: the SHA-256 of the seed revealed after round 1523692 is the hash shown while it ran. For the three bets the hash was read during the countdown, before the drand round was even named. Rotation does not apply |
| 02-rng | Four reference cases, the record and the Verify tab of each bet, 5,013 finished rounds from Duel's history, 50 drand beacons from the drand network | Passed: every result reproduces to eight decimals, every hash matches, every round started at the second of its drand beacon, no drand round was used twice, and the 50 drand values are the signatures the drand network published. Duel's verifier shows 1.58× for bet 1 and 1.44× for bet 3, the results of our code |
| 03-game-logic | The game as it opens in a private window | Passed. The setting screenshots do not apply |
| 04-rtp-payouts | Payout rule, measured balances and rakeback, RTP of every cash-out target | Passed: 99.9 % for every target before the rakeback |
| 05-simulation | The 5,013 real rounds against the chances of the formula | Passed: chi-squared 6.04 on 8 degrees of freedom |
| 06-production | One record with a gain and one with a loss | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-25 |

## Rerun

From the root of this repository:

- `node duel/audits/crash/02-rng/verify.mjs` checks the session bets, the 5,013 rounds of Duel's history and the drand values
- `node duel/audits/crash/04-rtp-payouts/rtp.mjs` computes the exact RTP of the cash-out targets and writes `04-rtp-payouts/enumeration.json`
- `node duel/audits/crash/05-simulation/simulate.mjs` tests the crash points of the history against the formula and writes `05-simulation/simulation.json`

`node duel/audits/crash/run.mjs` runs all three in order and fails if one fails.

## The Session of 2026-11-25

- Three bets of 0.01 USD with automatic cash-outs at 2.00, 1.50 and 1.10, in rounds 1523685, 1523687 and 1523689.
- Round 1523685 crashed at 1.58×: the bet at 2.00 lost. Rounds 1523687 (3.3594×, shown as 3.35×) and 1523689 (1.44×) reached their targets: the bets paid exactly 1.5 and 1.1 times the stake of 0.0100140196 USDT.
- During the countdown of each of the three rounds Duel's round data showed the server seed hash and no drand round. After the rounds the revealed seeds match those hashes.
- The rakeback pool grew by exactly 0.1 % of the three stakes.

## Findings

1. **Neither side knows the result before the bets close.** The server seed is fixed and shown as a hash before the round; the drand beacon is published only when the round starts. The 5,013 rounds all started at the exact second of their beacon.
2. **Zero Edge holds, as a rakeback.** Every cash-out target returns 99.9 %, and 0.1 % of every stake went into the rakeback pool.
3. **The 5,013 most recent rounds are correct.** Every hash, every result and every drand value checks out, the round numbers have no gaps, and the results follow the chances of the formula.
4. **The drand round is named only when the round starts, not in advance.** Duel could in principle wait for a later beacon. The timing of the 5,013 rounds shows no sign of that: the starts fit a fixed pause after the previous round, rounded up to the next beacon, with two exceptions of a few tenths of a second to 2.5 seconds. A check that rules it out completely needs the drand round in the data before the bets close.
5. **The code reads the drand value as text.** On average 20.5 of the 48 bytes are not valid UTF-8 and all become the same replacement character. What remains is still far more randomness than the result needs, so this has no practical effect, but the value is meant to be used as bytes.
6. **0.1 % of the rounds crash at 1.00×.** That is the 0.1 % edge; it is part of the 99.9 %.

