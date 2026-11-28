# Stake Snakes

Status: audited. The commitment, the random numbers, the boards, the exact RTP and the simulation are checked on one session of 30 bets.

## The Game

The board has a start tile and eleven tiles around it, one for every sum of two dice from 2 to 12. A tile carries a multiplier or a snake. A game has up to five rolls of two dice. Each roll lands on the tile of its sum: a multiplier is multiplied into the total, a snake ends the game and the bet is lost. The player can cash out after every roll that did not hit a snake. The difficulty sets how many of the eleven tiles are snakes: easy 1, medium 3, hard 5, expert 7, master 9. All five rolls are fixed when the bet is placed.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per die, ten in total, so the bytes run into round 1.
3. `die = floor(float × 6) + 1`. Floats 1 and 2 are the first roll, floats 3 and 4 the second, and so on.
4. The sum of a roll picks the tile. The first roll is played on the board the game shows before the bet. The second to fifth roll are played on a board on which the lowest multiplier is higher (see the table below).
5. The total multiplier is the product of the multipliers hit. The payout is the bet amount times this product.

The first bet after a rotation has nonce 1. Code: [snakes.mjs](../../provably-fair/snakes.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Snakes". The documentation gives the dice and not the multipliers. The boards in the code are read from the game and from bet records, one screenshot each.

| Difficulty | Sums with a snake | Multipliers of the other sums, from 2 or 12 inwards | Lowest multiplier from the second roll on |
|---|---|---|---|
| Easy | 7 | 2.00×, 1.30×, 1.20×, 1.10×, 1.01× | 1.08× |
| Medium | 6, 7, 8 | 4.00×, 2.50×, 1.40×, 1.11× | 1.20× |
| Hard | 5 to 9 | 7.50×, 3.00×, 1.38× | 1.50× |
| Expert | 4 to 10 | 10.00×, 3.82× | 4.00× |
| Master | 3 to 11 | 17.64× | 18.00× |

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 32 reference cases, the bet history, each of the 30 bets after its last roll and on its bet record, the total after every roll that did not hit a snake, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: all 150 rolls of the 30 bets reproduce with both dice, Stake's own calculation shows the same bytes, the same floats and the same dice as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window and the board of the first roll at all five difficulties | Passed: five difficulties with 1, 3, 5, 7 and 9 snake tiles |
| 04-rtp-payouts | The boards of the first and of the later rolls, the exact chance and the exact RTP of cashing out after 1 to 5 rolls at every difficulty | Passed: RTP 98.0000 % to 98.0556 % |
| 05-simulation | 10,000,000 simulated games | Passed: one chi-squared test of each of the ten dice against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 109 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/snakes/02-rng/verify.mjs
node stake/audits/snakes/04-rtp-payouts/rtp.mjs
node stake/audits/snakes/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/snakes/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgsnakes20261121jqo0`, set before the first bet. Server seed hash before play: `d061e6ea…809c`.
- 30 bets of 0.01 USDT, nonces 1 to 30: 5 on easy, 8 on medium, 5 on hard, 6 on expert and 6 on master. 39 rolls were played. 3 bets were cashed out, 21 hit a snake on the first roll and 6 on the second. The first 15 bets followed the plan. Bets 16 to 30 were added to see the board of the later rolls at more difficulties and a second cash-out after more than one roll.
- Revealed server seed after the rotation: `8e3f6386…031c`. Its SHA-256 is the hash shown before play. The next hash shown before play, `1544a59b…0a02`, became the active hash after the rotation.
- Every bet reproduces. A bet record shows the two dice and the tile of all five rolls, also of the rolls that were not played: all 300 dice of the 30 bets are the dice our code computes from the seed, and every tile is the multiplier or the snake of our boards.
- The total multiplier and the total profit after every roll that did not hit a snake are on screenshots, 12 in all. Bet 5 on easy went 1.01×, 1.11×, 1.20× and bet 30 on medium 1.11×, 1.33×.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same dice as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The house edge is taken once, on the first roll.** On the board of the first roll the expected multiplier of a roll is 0.98 (0.9806 on easy). From the second roll on the lowest multiplier is higher, 1.08× instead of 1.01× on easy and 18.00× instead of 17.64× on master, and the expected multiplier of a roll is 1.00. So the RTP is 98.00 % (98.06 % on easy) whether the player cashes out after one roll or after five. Rolling again costs nothing on average.
2. **The game shows the second board only once the second roll is made.** Before a bet and after the first roll the board carries the multipliers of the first roll. The other values appear with the second roll. A bet record and Stake's calculation page show each roll with the multiplier of its own board.
3. **Stake's documentation does not give the multipliers.** It describes the dice. The boards, and the fact that the first roll has its own board, can only be read from the game.
4. **Stake pays the exact product.** Bet 5 hit 1.01×, 1.10× and 1.08×. The game showed 1.20× and a profit of 0.0019988, and paid 0.0119988, which is 0.01 × 1.19988. Bet 30 paid 0.01332 for 1.11× and 1.20×.
5. **The dice are almost perfectly even.** Four faces of a die are produced by 715,827,883 of the 2³² floats and the faces 3 and 6 by 715,827,882. No face is more than 0.0000002 % likelier than another.
6. **Stake computes Snakes with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `snakestest`, nonce 1411019 and difficulty easy, the four bytes give 0.166666668141 and make the first die a 2, so the first roll is 2 + 4 and pays 1.01×. The first three bytes alone give 0.166666626930 and would make it a 1, and the roll 1 + 4 would pay 1.10×. Stake's calculation page shows 2 + 4.
7. **The highest multiplier is 1,851,776.64×.** It needs five rolls of 2 or 12 on master, 17.64 × 18⁴. The chance is 1 in 1,889,568.

## Open

- Coverage of the tiles. The session hit a multiplier 12 times, on 9 different tiles of the two boards, and paid three bets. On master no bet got past the first roll, so 18.00× is taken from a bet record that shows it for a roll that was not played, and 17.64× from the board alone.
- A game of four or five rolls. The longest game of the session had three. The product of five multipliers can have ten decimals, and how Stake brings it to the eight decimals of a payout was not seen.
