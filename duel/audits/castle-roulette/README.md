# Duel Castle Roulette

Status: audited. The commitments, the results, the drand values, the payouts and the rakeback are checked on 18 bets in three rounds and on 124 finished rounds.

## The Game

A shared round every 30 seconds, run on a live stream with a host. The wheel has 48 fields in six sectors: 2× (24 fields), 4× (12), 8× (6), 16× (3), 24× (2) and 48× (1). A bet is placed on one sector and pays the stake times its multiplier when the result lies in it. The lowest stake is 0.01 USD.

## How a Result Is Computed

1. Every round has its own server seed. Duel shows the SHA-256 of its bytes while the round takes bets and reveals the seed after the round.
2. The round takes the drand beacon of the drand quicknet chain that is published when it starts, as in [Crash](../crash/README.md). drand is a public source of randomness run by independent organisations; nobody knows a beacon before it is published.
3. The drand value (the BLS signature of the beacon, 48 bytes) is read as UTF-8 text, and `digest = HMAC-SHA256(key = serverSeed read as hex bytes, message = "<that text>:0")`.
4. `result = (first 8 hex characters as a number) mod 48`.
5. Result 0 is the 48× sector, 1 and 2 are 24×, 3 to 5 are 16×, 6 to 11 are 8×, 12 to 23 are 4×, 24 to 47 are 2×.

Code: [castle-roulette.mjs](../../provably-fair/castle-roulette.mjs). Specification: [Duel's verifier code](../../docs/provably-fair-2026-11-24.md), section "Castle Roulette", for steps 3 and 4. The verifier gives only the result. Step 5 is in the game's client code (module `wheel`, with the ranges `startIndex` to `endIndex` of each sector), and the records of the session show it: roll 26 is 2×, roll 12 is 4×, roll 11 is 8×.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The Fairness panel of round 1163961 while it took bets and after it | Passed: the SHA-256 of the seed revealed after the round is the hash shown while it took bets. The drand round was not named before the round. Rotation does not apply |
| 02-rng | Four reference cases, the game with the bets and after the result of each round, the record and the Verify tab of each of the 18 bets, 124 finished rounds from Duel's list, 21 drand beacons from the drand network, Duel's verifier for the first and the last round | Passed: every result reproduces, every hash matches, every round used the drand round 10 after the one before, the 21 drand values are the signatures the drand network published, and Duel's verifier shows 26 and 11 for rounds 1 and 3, the results of our code |
| 03-game-logic | The game as it opens in a private window | Passed. The setting screenshots do not apply |
| 04-rtp-payouts | Payout rule, measured balances and rakeback, chance and RTP of every sector | Passed: 100 % for every sector, to within 0.0000008 % |
| 05-simulation | 1,000,000 simulated rounds and the 124 real ones | Passed: one chi-squared test of the 48 results, result in `simulation.json` |
| 06-production | One record with a gain and one with a loss | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620. Eight do not apply |
| 09-history | Log of this audit | Started 2026-11-25 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of this repository:

- `node duel/audits/castle-roulette/02-rng/verify.mjs` checks the 18 bets and their payouts, the finished rounds of Duel's list and the drand values
- `node duel/audits/castle-roulette/04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` in `04-rtp-payouts`
- `node duel/audits/castle-roulette/05-simulation/simulate.mjs [rounds]` (default 1,000,000 rounds) runs the simulation and writes `05-simulation/simulation.json`. With an argument it only prints the result

`node duel/audits/castle-roulette/run.mjs` runs all three in order and fails if one fails.

## The Session of 2026-11-25

- Three rounds, 1163952, 1163955 and 1163958, with one bet of 0.01 USD on each of the six sectors: 18 bets. Each bet took 0.0100135182 USDT.
- Round 1163952 rolled 26 (2×), round 1163955 rolled 12 (4×), round 1163958 rolled 11 (8×). In each round the bet on that sector paid exactly 2, 4 and 8 times the stake, to twelve decimals, and the other five bets paid nothing.
- The records of all 18 bets show the roll, its sector and the multiplier of the bet. Their Verify tabs show the round, the revealed server seed and the drand value.
- The Zero Edge rakeback pool did not change over the 18 bets.
- During round 1163961 the Fairness panel showed the server seed hash and "Published after Drand is selected" for the drand round. After the round the revealed seed matches the hash.

## Findings

1. **Every sector returns 100 %.** Each multiplier is 48 divided by the number of fields of its sector. Duel lists Castle Roulette with an edge of 0 %, and the rakeback pool did not grow.
2. **The result is taken modulo 48 without rejection sampling.** 2³² is not a multiple of 48, so results 0 to 15 come up one time in 2³² more often than results 16 to 47. The 48× sector and every sector except 2× return 100.0000007 %, the 2× sector 99.9999996 %. The difference is too small to matter, but the other originals of Duel reject the remainder.
3. **The drand round is named only when the round starts, but it follows a fixed schedule.** In all 124 rounds the drand round is exactly 10 after the one of the round before, 30 seconds. Duel could not choose a later beacon without breaking that pattern, which the list would show.
4. **The client code can add an edge to very large bets.** The game's code has a "scaling edge": the part of a bet above the player's daily Zero Edge allowance gets an edge of `(stake × (multiplier − 1)) / bankroll`, between 0.1 % and 5 %, with a bankroll of 50,000,000 in Duel's config. It shows the edge on the bet button. At 0.01 USD it was 0. How the server applies it is not in the verifier.
5. **The code reads the drand value as text**, as in Crash. Bytes that are not valid UTF-8 become the same replacement character. What remains is still far more randomness than the result needs.

## Open

- A bet large enough to show the scaling edge, to see whether the payout is reduced.
