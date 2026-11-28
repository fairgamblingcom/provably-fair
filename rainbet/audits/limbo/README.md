# Rainbet Limbo

Status: audited. The commitment, the random numbers, the payouts, the limits, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

The player picks a target multiplier from 1.01 to 100,000 and bets. If the result is equal to or higher than the target, the bet pays the bet times the target. Otherwise the bet is lost. The game states the win chance as 99 divided by the target, in percent. Bets run from 0.10 to 12,500, and the game states an RTP of 99.00 %.

## How a Result Is Computed

1. `v` = the first 32-bit number of the stream `HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:limbo:0")`
2. `result = 2³² / (v + 1) × 0.99`, cut off after two decimals, and at least 1

The first bet on a seed pair has nonce 0. Code: [limbo.mjs](../../provably-fair/limbo.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "Limbo", Current Logic, in use since 2026-04-20.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, each of the 15 bets after its round, the bet records of bets 6 to 15, Rainbet's verifier for the first and the last bet, for seed 123, for a result above the highest target and for a result below 1 | Passed: all 15 results reproduce and are the values the server sent, and Rainbet's verifier shows the same results |
| 03-game-logic | The rules of the game, the game in a private window, the lowest, the highest and an odd target, and both limits being enforced | Passed: the target runs from 1.01 to 100,000, the stated chance is 99 divided by the target |
| 04-rtp-payouts | The payout rule, the limits and the exact RTP of every target from 1.01 to 100,000 over all 2³² inputs | Passed: RTP 98.9977 % to 99.0000 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the results in ten ranges against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 40 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node.js and no packages:

```
node rainbet/audits/limbo/02-rng/verify.mjs
node rainbet/audits/limbo/04-rtp-payouts/rtp.mjs
node rainbet/audits/limbo/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `rtp-by-config.csv` and `enumeration.json`. `05-simulation/simulate.mjs` simulates 10,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/limbo/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fglimbo202611270zpr`, set before the first bet. Server seed hash before play: `744c37a2…b3b7`.
- 15 bets of 0.10, nonces 0 to 14, at targets of 2, 1.01, 1.02, 1.10, 1.25, 1.50, 3.33, 4, 5, 10, 25, 50, 100, 1,000 and 100,000. 6 bets won (targets 2, 1.01, 1.02, 1.10, 1.25 and 3.33), 9 lost.
- Revealed server seed after the rotation: `ec1f0e53…25cf`. Its SHA-256 is the hash shown before play. The next hash shown before play, `775ab961…c5f0`, became the active hash after the rotation.
- The server sends the result with two decimals and the payout with every bet. All 15 results are the values our code computes, every win paid the bet times the target, and the stated chance of every target was 99 divided by the target.
- Rainbet's verifier shows the same results as our code for the first and the last bet, for seed 123 and for two more inputs.

