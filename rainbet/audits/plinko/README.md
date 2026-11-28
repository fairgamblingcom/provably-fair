# Rainbet Plinko

Status: audited. The commitment, the paths, all 36 tables, the payouts, the exact RTP of Low, Medium and High and the simulation are checked on one session of 15 bets. The RTP of Rain is open.

## The Game

A ball falls through 8 to 16 rows of pegs into one of rows + 1 buckets. The player picks the rows and a risk level: Low, Medium, High or Rain. Each risk level has its own table of multipliers. In Rain some buckets are marked 2x to 100x: a ball that lands there draws an extra multiplier and drops another ball, and the multipliers stack. The game states an RTP of 99.00 % for Low, Medium and High and 96.00 % for Rain, and a maximum payout of 10,000x in Rain. Bets run from 0.10 to 2,000.

## How a Result Is Computed

1. A stream of 32-bit numbers: `HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:plinko:step")`; in Rain each ball uses `"clientSeed:nonce:round:plinko"`.
2. One bit per row, from the most significant bit of each number on: 1 is right, 0 is left. The bucket is the number of right bounces.
3. The bet pays the multiplier of that bucket in the table of the risk level and the rows.

The first bet on a seed pair has nonce 0. Code: [plinko.mjs](../../provably-fair/plinko.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "Plinko", Current Logic. The tables in that code are placeholders; the real ones are read from the game, see `04-rtp-payouts/pay-tables.json`.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, each of the 15 bets after its drop, the bet records of bets 6 to 15, Rainbet's verifier for the first and the last bet, for seed 123 and for a 16-row test | Passed: every path of the session is the path the server sent, bit for bit, and Rainbet's verifier shows the same multipliers as our code |
| 03-game-logic | The rules, the game in a private window, the 36 tables, the lowest, the highest and an odd setting | Passed: every payout of the session is the multiplier of its bucket |
| 04-rtp-payouts | The 36 tables and the exact RTP of the 27 tables of Low, Medium and High | Computed: the exact RTP of the 27 tables of Low, Medium and High. Rain is open |
| 05-simulation | 1,000,000 simulated drops on 16 rows | Passed: one chi-squared test of the buckets against the binomial chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 73 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node.js and no packages:

```
node rainbet/audits/plinko/02-rng/verify.mjs
node rainbet/audits/plinko/04-rtp-payouts/rtp.mjs
node rainbet/audits/plinko/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `rtp-by-config.csv` and `enumeration.json`. `05-simulation/simulate.mjs` simulates 1,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/plinko/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fgplinko20261127sj0m`, set by the rotation that ended the Mines session. Server seed hash before play: `aa5df9cc…42dc`.
- 15 bets of 0.10, nonces 0 to 14, on all four risk levels with 8 to 16 rows, four of them on Rain. No Rain bet landed in a rain bucket.
- Revealed server seed after the rotation: `9295cfbb…3d9f`. Its SHA-256 is the hash shown before play. The next hash shown before play, `b5b960ff…70f5`, became the active hash after the rotation.
- The server sends the path of every ball, the bucket and the payout. All 15 paths are the bits our code computes, and every payout is the bet times the bucket's multiplier.

## Open

- The RTP of Rain: the chances of the rain multipliers.
