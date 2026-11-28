# Stake Dragon Tower

Status: audited. The commitment, the random numbers, the multiplier rule, the exact RTP and the simulation are checked on one session of 21 bets.

## The Game

A tower has 9 levels. On every level some tiles hide an egg and the others end the round. The player opens one tile per level, from the bottom, and can cash out after any level passed. The difficulty sets how many tiles a level has and how many of them hide an egg: easy 3 of 4, medium 2 of 3, hard 1 of 2, expert 1 of 3, master 1 of 4. The whole tower is fixed when the bet is placed, and the game reveals it after the round.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per egg, level by level from the bottom. Easy needs 27 floats, so the bytes run into round 3.
3. The tiles of a level are numbered from 0, left to right. For every egg: `index = floor(float × tiles left)`, the tile at that index gets the egg and leaves the pool of the level.
4. After `n` levels the multiplier is `0.98 × (tiles / eggs)ⁿ`, rounded to two decimals.

The first bet after a rotation has nonce 1. Code: [dragon-tower.mjs](../../provably-fair/dragon-tower.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), sections "Dragon Tower" and "Shuffle of Game Events". The documentation does not give the multiplier. The rule in step 4 is taken from the game.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 23 reference cases, the bet history, the revealed tower and the bet record of each of the 21 bets, the multiplier after every level passed, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: the whole tower of all 21 rounds reproduces, Stake's own calculation shows the same bytes, the same floats and the same eggs in the same order as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window and the tower at easy, master and medium difficulty | Passed: five difficulties with 4, 3, 2, 3 and 4 tiles per level, 9 levels |
| 04-rtp-payouts | The multiplier rule and the exact chance and RTP of cashing out after 1 to 9 levels at every difficulty | Passed: RTP 97.8750 % to 98.2500 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of every draw against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 78 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/dragon-tower/02-rng/verify.mjs
node stake/audits/dragon-tower/04-rtp-payouts/rtp.mjs
node stake/audits/dragon-tower/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/dragon-tower/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgdragontower20261121q7dp`, set before the first bet. Server seed hash before play: `49c9fa57…5d09`.
- 21 bets of 0.01 USDT, nonces 1 to 21: 3 on easy, 4 on medium, 7 on hard, 3 on expert and 4 on master. 3 rounds were cashed out and 18 ended on a tile without an egg. The first 16 bets followed the plan. Bets 17 to 21 were added until a level was passed on hard and on master.
- Revealed server seed after the rotation: `43488c39…0b5d`. Its SHA-256 is the hash shown before play. The next hash shown before play, `05bf029e…6d27`, became the active hash after the rotation.
- Every round reproduces. After a round the game reveals all nine levels, and there is one screenshot per bet: every egg of every level lies on the tile our code computes from the seed, for all 21 towers.
- The multiplier and the profit after every level passed are on screenshots: 1.31×, 1.74× and 2.32× on easy, 1.47× and 2.21× on medium, 1.96× and 3.92× on hard, 2.94× on expert and 3.92× on master.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same eggs in the same order as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The house edge is about 2 %.** Dragon Tower returns 98 % where Dice, Mines and Wheel return 99 %.
2. **Stake computes Dragon Tower with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `dragontowertest`, nonce 14762229 and difficulty expert, the four bytes give 0.333333337214 and put the egg of the first level on tile 1. The first three bytes alone give 0.333333313465 and would put it on tile 0. Stake's calculation page shows tile 1.

## Open

- Coverage of the multiplier steps. The session showed 9 of the 45 steps and paid 3 of them. The other steps, up to 256,901.12× for nine levels on master, follow from the same rule but were not reached.
