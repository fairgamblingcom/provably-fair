# Stake Slide

Status: audited. Four bets are placed on four days, and all four rounds reproduce from their hashes and lie on one chain. The exact RTP of every target and a simulation are done.

## The Game

All players bet on the same round. Every player sets a target multiplier before the round. The round produces one multiplier. A bet wins when that multiplier is at least its target and pays the stake times the target.

## How a Result Is Computed

1. Every round has a hash. The hash of a round is the SHA-256 of the hash of the round after it, so the whole chain was fixed before the first round, and every revealed hash can be checked against the ones before it.
2. `digest = HMAC-SHA256(key = round hash, message = salt)`. The salt is the hash of Bitcoin block 650,200 and is the same for every round. The bet record shows it as "Seed".
3. `n` = the first eight hex characters of the digest as an integer
4. `multiplier = floor(2³² / (n + 1) × 0.98 × 100) / 100`, and at least 1

Code: [slide.mjs](../../provably-fair/slide.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Slide". The documentation refers to a seeding thread on BitcoinTalk for the whole method. Steps 2 to 4 reproduce the rounds in `02-rng/reference-cases.json`.

## What Is on File

- Bet 1 of 2026-11-22, 18:05: 0.01 USDT on a target of 2.00×. The round ended at 1.61×, the stake was lost.
- Bet 2 of 2026-11-23, 16:10: 0.01 USDT on a target of 2.00×. The round ended at 2.42×, the bet paid 0.02.
- Bet 3 of 2026-11-24, 11:55: 0.01 USDT on a target of 2.00×. The round ended at 3.00×, the bet paid 0.02.
- Bet 4 of 2026-11-25, 11:40: 0.01 USDT on a target of 2.00×. The round ended at 2.63×, the bet paid 0.02.
- All four rounds compute to the multiplier the bet record shows.
- The hash of the round of bet 2 leads back to the hash of the round of bet 1 in 3,703 steps of SHA-256, the hash of bet 3 to the hash of bet 2 in 3,310 steps and the hash of bet 4 to the hash of bet 3 in 3,981 steps: all four rounds lie on one chain.

## The RTP

- A target t wins in `floor(98 × 2³² / (100 t))` of the 2³² values of `n`. Over every target from 1.01× to 1,000,000× in steps of 0.01 the RTP is 97.9767 % (at 999,778.62×) to 98.0000 %. Up to 1,000× it is 98.0000 % to four decimals, at 1,000,000× 97.9984 %. The edge is taken once per round, not per step. The data is in `04-rtp-payouts/enumeration.json` and `rtp-by-config.csv`.
- Precision: at 40 targets one round has a value of exactly the target, and the formula in double precision lands just below it. For `n` = 3,758,096,383 the exact value is 1.12, double precision gives one hundredth less after the cut. If the server computes in double precision, that round loses a bet on the target, which lowers the RTP of these 40 targets by at most 0.0156 percentage points. The lowest RTP stays 97.9767 %. No round on file shows which of the two the server uses. The 40 targets are listed in `enumeration.json`.
- Simulation: 10,000,000 rounds from random hashes. One chi-squared test of the results in ten ranges against the exact chances passes (z -0.56), result in `05-simulation/simulation.json`.

## Findings

1. **Stake's documentation does not give the method.** The section on Slide has one sentence that refers to a seeding thread on BitcoinTalk. The formula above is not on Stake's site.

## Open

- More bets, placed over several days at times chosen at random, and the chain between all of them.
- The hash of the chain that Stake published before the first round, and when Bitcoin block 650,200 was mined.
- The standard screenshots, among them the lowest and the highest target the game accepts. `07-evidence/index.json` lists each.

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/slide/02-rng/verify.mjs
node stake/audits/slide/04-rtp-payouts/rtp.mjs
node stake/audits/slide/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/slide/run.mjs` runs them in order.
