# Stake Plinko

Status: audited. The commitment, the random numbers, the payout tables, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

A ball falls through 8 to 16 rows of pins. At every row it goes left or right. Below the last row are the bins, one more than there are rows, each with a multiplier. The player picks the number of rows and one of four risk levels: low, medium, high or expert. Each of the 36 settings has its own table of multipliers.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per row.
3. `direction = floor(float × 2)`: 0 is left, 1 is right.
4. The ball ends in the bin whose number is the count of steps to the right. Bin 0 is the leftmost. The payout is the bet amount times the multiplier of that bin.

The first bet after a rotation has nonce 1. Code: [plinko.mjs](../../provably-fair/plinko.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Plinko". The documentation does not give the multipliers. The 36 tables in the code are read from the game, one screenshot each.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 16 reference cases, the bet history, the bet record of each of the 15 bets, Stake's verifier with its calculation for the first and the last bet | Passed: all 15 bets of the session reproduce, and Stake's own calculation shows the same bytes, the same directions and the same bin as our code. The precision test does not apply to Plinko, the reason is in `07-evidence/index.json` |
| 03-game-logic | The game as it opens in a private window, at low risk with 8 rows, at expert risk with 16 rows, at low risk with 10 rows, and all 36 payout tables | Passed: four risk levels, 8 to 16 rows, multipliers from 0.1× to 10,000×, and the chance the game states for a bin equals the exact chance |
| 04-rtp-payouts | The 36 payout tables, the exact chance of every bin and the exact RTP of every setting | Passed: RTP 98.9063 % to 99.1602 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the directions against their exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 15 standard screenshots and 69 extras, all 2880×1620. One standard screenshot does not apply |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/plinko/02-rng/verify.mjs
node stake/audits/plinko/04-rtp-payouts/rtp.mjs
node stake/audits/plinko/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/plinko/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgplinko202611213uhx`, set before the first bet. Server seed hash before play: `d50a082c…1341`.
- 15 bets of 0.01 USDT, nonces 1 to 15, three at each of five settings: low risk with 8 rows, medium with 9, high with 11, expert with 16 and high with 16.
- Revealed server seed after the rotation: `cbe841c5…d0cd`. Its SHA-256 is the hash shown before play. The next hash shown before play, `9c865425…c439`, became the active hash after the rotation.
- Every bet reproduces: the multiplier and the payout of all 15. Each bet has its own bet record on two screenshots, with the result, the risk level, the rows, the seeds and the nonce.
- For the first and the last bet Stake's calculation page shows the same bytes, the same direction at every row and the same bin as our code.
- The account balance moved by the payout minus the bet after every bet.

## Findings

1. **The RTP depends on the setting.** It runs from 98.9063 % (medium risk with 8 or 10 rows) to 99.1602 % (high risk with 11 rows). 18 of the 36 settings return less than 99 % and 18 return more. The full list is in `04-rtp-payouts/rtp-by-config.csv`.
2. **Left and right are exactly even.** A float is below 0.5 for exactly half of its 2³² values, so every path through the pins has the same chance and the chance of a bin is the number of paths that lead to it. Nothing in the mapping favors a side.
3. **The chance the game states for a bin is the exact chance.** At low risk with 8 rows the game states 0.3906 % for the outer bin, which is 1 of 256 paths. At expert risk with 16 rows it states 0.0015 % for the 10,000× bin, which is 1 of 65,536 paths.
4. **Stake pays the multiplier in the table.** All 15 payouts of the session equal 0.01 times the multiplier of the bin our code computes.
5. **Stake's documentation gives no multipliers for Plinko.** The game offers four risk levels and nine row counts. The Plinko section of the documentation names no risk level and no multiplier, so the 36 tables can only be taken from the game itself.

## Open

- Coverage of the multipliers. The session paid 9 different multipliers. The high multipliers, up to 10,000×, are in the tables on the screenshots but were not reached.
