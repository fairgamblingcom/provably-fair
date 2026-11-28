# Stake Keno

Status: audited. The commitment, the random numbers, the payout tables, the RTP and the simulation are checked on one session of 15 bets.

## The Game

The board has the numbers 1 to 40. The player picks 1 to 10 of them and one of four risk levels: classic, low, medium or high. The game then draws 10 numbers. The payout depends on how many of the picked numbers were drawn. Each of the 40 settings, a risk level with a number of picks, has its own table of multipliers.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per drawn number, 10 in total, so the bytes run into round 1.
3. The numbers 1 to 40 form a pool. For every draw: `index = floor(float × numbers left)`, the number at that index is drawn and leaves the pool.
4. The payout is the bet amount times the multiplier for the number of hits.

The first bet after a rotation has nonce 1. Code: [keno.mjs](../../provably-fair/keno.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), sections "Keno" and "Shuffle of Game Events". The documentation does not give the multipliers. The 40 tables in the code are read from the game, one screenshot each.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, the board and the bet record of each of the 15 bets, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: all 15 bets of the session reproduce with every drawn number, Stake's own calculation shows the same bytes, the same intermediate values and the same order of numbers as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window, with 1 number at classic risk, with 10 numbers at high risk, with 6 numbers at classic risk, and all 40 payout tables | Passed: four risk levels, 1 to 10 picks, multipliers up to 1,000×, and the chance the game states equals the chance in our table |
| 04-rtp-payouts | The 40 payout tables, the chance of every number of hits and the RTP of every setting | Passed: RTP 98.6538 % to 99.0689 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of every draw against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 88 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/keno/02-rng/verify.mjs
node stake/audits/keno/04-rtp-payouts/rtp.mjs
node stake/audits/keno/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/keno/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgkeno20261121qk22`, set before the first bet. Server seed hash before play: `3465748b…4d21`.
- 15 bets of 0.01 USDT, nonces 1 to 15, three at each of five settings: classic risk with 1 number, low with 3, medium with 5, high with 10 and classic with 10. 2 bets paid out and 13 paid nothing.
- Revealed server seed after the rotation: `957ca329…3097`. Its SHA-256 is the hash shown before play. The next hash shown before play, `f7075f1a…0285`, became the active hash after the rotation.
- Every bet reproduces. After each draw the board shows the 10 drawn numbers, and there is one screenshot per bet: all 150 drawn numbers are the numbers our code computes from the seed. The hits and the payout match for all 15.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same numbers in the same order as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The RTP depends on the setting.** It runs from 98.6538 % (medium or high risk with 2 numbers) to 99.0689 % (low risk with 9 numbers). 30 of the 40 settings return less than 99 %, 2 return exactly 99 % (1 number at classic or high risk) and 8 return more. The full list is in `04-rtp-payouts/rtp-by-config.csv`.
2. **The draw is almost perfectly even.** With 40 numbers left, 16 indexes are produced by 107,374,183 of the 2³² floats and 24 by 107,374,182. Over the 10 draws the chance of any outcome differs from a perfectly even draw by less than 0.00001 % of itself, whichever numbers are picked. The RTP of a setting moves by less than that.
3. **Stake computes Keno with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `kenotest` and nonce 727022, the four bytes give 0.200000044424 and draw 9 as the first number. The first three bytes alone give 0.199999988079 and would draw 8. Stake's calculation page shows 9.
4. **The chance the game states is the chance in our table.** With 1 number the game states 25 % for a hit. With 6 numbers at classic risk it states 12.69285480 % for 3 hits, and with 10 numbers 0.00000012 % for 10 hits, which is 1 in 847,660,528.
5. **Stake pays the multiplier in the table.** The two winning bets paid 0.011 and 0.04 on a bet of 0.01, the 1.10× and 4.00× of their tables. The 13 other bets had hit counts that pay nothing in their tables, and paid nothing.

## Open

- Coverage of the multipliers. The session paid 2 different multipliers. The others, up to 1,000×, are in the tables on the screenshots but were not reached.
