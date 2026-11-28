# Shuffle Slide

Status: audited. The algorithm is written and reproduces the four rounds with a bet of this audit, and their hashes lie on one chain. The exact RTP of every target and a simulation are done.

## The Game

All players bet on the same round. Every player sets a target multiplier before the round. The round produces one multiplier. A bet wins when that multiplier is at least its target and pays the stake times the target.

## How a Result Is Computed

1. Every round has a hash. The hash of a round is the SHA-256 of the hash of the round after it.
2. `digest = HMAC-SHA256(key = round hash, message = seed)`. The seed is the hash of Bitcoin block 952294 and is the same for every round.
3. `n` = the first eight hex characters of the digest as an integer
4. `multiplier = floor(2³² / (n + 1) × 0.98 × 100) / 100`, and at least 1

Code: [slide.mjs](../../provably-fair/slide.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Slide". The documentation says that Slide uses the same process as Crash and names the Bitcoin block. It does not say how the multiplier follows from the hash and the seed. Steps 2 to 4 reproduce the round in `02-rng/reference-cases.json`.

## What Is on File

- Bet 1 of 2026-11-22: 0.01 USDT on a target of 2.00×, in game 589949. The round ended at 2.35×, and the bet paid 0.02. The record of the round shows the hash `b61770ce…0c22` and the seed. The formula gives 2.35 for them. With the 0.99 of Crash it would give 2.37.
- Bet 2 of 2026-11-23, 15:43: 0.01 USDT on a target of 2.00×, in game 592285. The round ended at 1.20×, the stake was lost. The formula gives the same multiplier.
- Bet 3 of 2026-11-24, 11:49: 0.01 USDT on a target of 2.00×, in game 595174. The round ended at 4.33×, the bet paid 0.02. The formula gives the same multiplier.
- Bet 4 of 2026-11-25, 11:45: 0.01 USDT on a target of 2.00×, in game 598614. The round ended at 1.57×, the stake was lost. The formula gives the same multiplier.
- The hash of game 592285 leads back to the hash of game 589949 in 2,336 steps of SHA-256, the hash of game 595174 to the hash of game 592285 in 2,889 steps and the hash of game 598614 to the hash of game 595174 in 3,440 steps, one per game in between: all four rounds lie on one chain.

## The RTP

- A target t wins in `floor(98 × 2³² / (100 t))` of the 2³² values of `n`. Over every target from 1.01× to 1,000,000× in steps of 0.01 the RTP is 97.9767 % (at 999,778.62×) to 98.0000 %. Up to 1,000× it is 98.0000 % to four decimals, at 1,000,000× 97.9984 %. The edge is taken once per round, not per step. The data is in `04-rtp-payouts/enumeration.json` and `rtp-by-config.csv`.
- Precision: at 40 targets one round has a value of exactly the target, and the formula in double precision lands just below it. For `n` = 3,758,096,383 the exact value is 1.12, double precision gives one hundredth less after the cut. If the server computes in double precision, that round loses a bet on the target, which lowers the RTP of these 40 targets by at most 0.0156 percentage points. The lowest RTP stays 97.9767 %. No round on file shows which of the two the server uses. The 40 targets are listed in `enumeration.json`.
- Simulation: 10,000,000 rounds from random hashes. One chi-squared test of the results in ten ranges against the exact chances passes (z -0.14), result in `05-simulation/simulation.json`.

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/slide/02-rng/verify.mjs
node shuffle/audits/slide/04-rtp-payouts/rtp.mjs
node shuffle/audits/slide/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the rounds on file and the hash chain between them from `02-rng/reference-cases.json`. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/slide/run.mjs [rounds]` runs all three in order.

## Open

- More bets, placed over several days at times chosen at random, and the chain between all of them.
- Whether a result equal to the target wins. This audit assumes it does.
- The hash of the chain that Shuffle published before the first round, and when Bitcoin block 952294 was mined.
- The standard screenshots, among them the lowest and the highest target the game accepts. `07-evidence/index.json` lists each.

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

