# Shuffle Crash

Status: audited. The algorithm is written and reproduces the four rounds with a bet of this audit, and their hashes lie on one chain. The exact RTP of every target and a simulation are done.

## The Game

All players bet on the same round. A multiplier rises from 1.00× until it crashes. A player who cashes out before the crash is paid the stake times the multiplier at that moment, by hand or at a multiplier set before the round. Everyone still in the round at the crash loses the stake.

## How a Result Is Computed

1. Every round has a hash. The hash of a round is the SHA-256 of the hash of the round after it, so the whole chain was fixed before the first round, and every revealed hash can be checked against the ones before it.
2. `digest = HMAC-SHA256(key = round hash, message = seed)`. The seed is the hash of Bitcoin block 779588 and is the same for every round.
3. `n` = the first eight hex characters of the digest as an integer
4. `multiplier = floor(2³² / (n + 1) × 0.99 × 100) / 100`, and at least 1

Code: [crash.mjs](../../provably-fair/crash.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Crash". The documentation gives steps 1 and 2 only in part: it describes the chain and the seed and does not say how the multiplier follows from them. Steps 2 to 4 reproduce the rounds in `02-rng/reference-cases.json`.

## What Is on File

- Bet 1 of 2026-11-22: 0.01 USDT with a cash-out at 2.00×, in game 4210911. The round ended at 2.25×, the bet was cashed out at 2.00× and paid 0.02. The record of the round shows the hash `ed37905e…6eef` and the seed. The formula gives 2.25 for them.
- The example of the documentation: the hash of game 1323184 is the SHA-256 of the hash of game 1323185. The hash of game 4210911 of bet 1 leads back to the hash of game 1323185 in 2,887,726 steps, so the documentation's example lies on the same chain.
- Bet 2 of 2026-11-23, 15:41: 0.01 USDT with a cash-out at 2.00×, in game 4213034. The round crashed at 1.87×, the stake was lost. The formula gives the same multiplier.
- Bet 3 of 2026-11-24, 11:48: 0.01 USDT with a cash-out at 2.00×, in game 4215651. The round crashed at 1.25×, the stake was lost. The formula gives the same multiplier.
- Bet 4 of 2026-11-25, 11:43: 0.01 USDT with a cash-out at 2.00×, in game 4218755. The round crashed at 714.95×, the bet paid 0.02. The formula gives the same multiplier.
- The hash of game 4213034 leads back to the hash of game 4210911 in 2,123 steps of SHA-256, the hash of game 4215651 to the hash of game 4213034 in 2,617 steps and the hash of game 4218755 to the hash of game 4215651 in 3,104 steps, one per game in between: all four rounds lie on one chain.

## The RTP

- A cash-out target t wins in `floor(99 × 2³² / (100 t))` of the 2³² values of `n`. Over every target from 1.01× to 1,000,000× in steps of 0.01 the RTP is 98.9767 % (at 999,769.02×) to 99.0000 %. Up to 1,000× it is 99.0000 % to four decimals, at 1,000,000× 98.9996 %. The edge is taken once per round, not per step. The data is in `04-rtp-payouts/enumeration.json` and `rtp-by-config.csv`.
- Precision: at 40 targets one round has a value of exactly the target, and the formula in double precision lands just below it. For `n` = 3,221,225,471 the exact value is 1.32, double precision gives one hundredth less after the cut. If the server computes in double precision, that round loses a bet on the target, which lowers the RTP of these 40 targets by at most 0.0215 percentage points. The lowest RTP stays 98.9767 %. No round on file shows which of the two the server uses. The 40 targets are listed in `enumeration.json`.
- Simulation: 10,000,000 rounds from random hashes. One chi-squared test of the results in ten ranges against the exact chances passes (z -0.70), result in `05-simulation/simulation.json`.

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/crash/02-rng/verify.mjs
node shuffle/audits/crash/04-rtp-payouts/rtp.mjs
node shuffle/audits/crash/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the rounds on file and the hash chain between them from `02-rng/reference-cases.json`. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/crash/run.mjs [rounds]` runs all three in order.

## Open

- More bets, placed over several days at times chosen at random, and the chain between all of them.
- The hash of the chain that Shuffle published before the first round, and when Bitcoin block 779588 was mined.
- The standard screenshots, among them the lowest and the highest target the game accepts. `07-evidence/index.json` lists each.

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

