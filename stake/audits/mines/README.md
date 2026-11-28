# Stake Mines

Status: audited. The commitment, the random numbers, the payout rule, the exact RTP and the simulation are checked on one session of 15 bets and on 10,000 live bets. Open is the coverage of the high multipliers.

## The Game

The board has 25 tiles. The player picks the number of mines, from 1 to 24, and opens tiles one by one. Every safe tile raises the multiplier, and the player can cash out after any safe tile. Opening a mine ends the round and pays nothing. After the round Stake shows where all the mines were.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per mine.
3. The tiles are numbered 0 to 24 from left to right, top to bottom. For every mine: `index = floor(float × tiles left)`, the tile at that index gets the mine and leaves the pool.
4. After `k` safe tiles with `m` mines the multiplier is `0.99 × C(25, k) / C(25 − m, k)`.

The first bet after a rotation has nonce 1. Code: [mines.mjs](../../provably-fair/mines.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), sections "Mines" and "Shuffle of Game Events". The documentation does not give the multiplier. The rule in step 4 is taken from Stake's replies to the live bets.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, the board after each of the 15 bets, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: all 15 bets of the session reproduce with every mine on its tile, Stake's own calculation shows the same bytes, the same intermediate values and the same order of mines as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window, with 1 mine, with 24 mines, with 12 mines (the highest multiplier) and with 7 mines, and a round with an odd multiplier before the cash-out | Passed: the slider runs from 1 to 24 mines, the highest multiplier is 5,148,297×, and the chance the game states equals the chance in our table. |
| 04-rtp-payouts | Payout rule, exact RTP of all 300 settings | Passed: RTP 98.999998 % to 99.000002 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of every draw against its exact chances, result in `simulation.json` |
| 06-production | 10,000 live bets in 10 blocks of 1,000, each block on its own seed pair | Passed: all 10,000 bets reproduce. Open: 141 of the 300 multipliers were never paid out |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 20 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/mines/02-rng/verify.mjs
node stake/audits/mines/04-rtp-payouts/rtp.mjs
node stake/audits/mines/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/mines/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgmines20261121iveg`, set before the first bet. Server seed hash before play: `2580701a…1582`.
- 15 bets of 0.01 USDT, nonces 1 to 15, three at each of five settings: 1 mine with 1 tile opened, 3 mines with 2 tiles, 7 mines with 3 tiles, 12 mines with 1 tile and 24 mines with 1 tile. 10 rounds were cashed out and 5 ended on a mine.
- Revealed server seed after the rotation: `93479fd8…3d3a`. Its SHA-256 is the hash shown before play. The next hash shown before play, `71f69f87…c2e9`, became the active hash after the rotation.
- Every bet reproduces. After each round Stake shows the whole board, and there is one screenshot per bet: all mines of all 15 bets lie on the tiles our code computes from the seed. Win or loss and the payout match for all 15.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same mines in the same order as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## The Live Bets of 2026-11-20

- 10,000 bets of 0.001001 USDT. The number of mines runs from 1 to 24 in equal shares, and the tiles to open were fixed before the first bet.
- 10 blocks of 1,000 bets, nonces 1 to 1,000. Each block has its own client seed and its own server seed. Every revealed server seed hashes to the hash Stake showed before the block, and the hash of every block was announced as the next hash in the block before.
- The mines Stake reported are the mines our code computes from the seed, in the same order, for all 10,000 bets.
- 8,834 rounds ended on a mine and 1,166 were cashed out. Every payout equals the bet amount times the multiplier, bit for bit. The account balance moved by exactly the payout minus the bet after every bet, without a gap over all 10,000 bets.
- Kept here are `live-bets.csv` (one line per bet), `live-blocks.json` (the seeds) and `live-check.json` (the result).

## Findings

1. **The RTP is 99 % for every setting.** Over all 300 settings it lies between 98.999998 % and 99.000002 %. The small spread comes from the mapping of floats to tiles: with 25 tiles left, 21 indexes are produced by 171,798,692 of the 2³² floats and 4 by 171,798,691.
2. **Stake pays the exact multiplier.** All 1,166 payouts of the live bets equal the bet amount times `0.99 × C(25, k) / C(25 − m, k)` without rounding. 708 of them have fractions below the 8th decimal, and the balance moved by these fractions too. The session shows the same on screen: three wins that the game displays as 0.01285714 each raised the balance by 0.00857143 in total (bets 4 to 6). Three times the displayed value would be 0.00857142, three times the exact value 0.0128571428… gives 0.00857143.
3. **Stake computes Mines with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `minestest`, nonce 678084 and 1 mine, the four bytes give 0.760000008857 and put the mine on tile 19. The first three bytes alone give 0.759999990463 and would put it on tile 18. Stake's calculation page shows 19.
4. **The chance the game states is the chance in our table.** With 1 mine the game states 4.000000 % for opening all 24 safe tiles and a profit of 2.375 on a bet of 0.1, which is 24.75×. With 12 mines it states 0.000019 % and a profit of 514,829.6, which is 5,148,297×, the highest multiplier of the game.

## Open

- Coverage of the multipliers. The live bets showed 207 of the 300 multipliers and paid out 159 of them. The highest multiplier paid was 569.25× (21 mines, 3 tiles), the highest shown 1,442.1×. The other multipliers, up to 5,148,297×, follow from the same rule but were not reached.
