# Stake Tome of Life

Status: audited. The commitment, the random numbers, the reels, the lines, the payouts, a bonus round, a bought bonus and the simulation are checked on one session of 33 bets. The exact RTP by the rules of the game is 97.83 %. One rule could not be observed in the session and is listed under Open.

## The Game

A slot with five reels and three rows. The player sets the bet amount and the number of lines, from 1 to 20, and the bet is split evenly between the lines. A line pays for equal symbols from the left reel on. The Tome is the wild: it stands for every symbol except the healer and doubles the win. Healers pay anywhere on the reels, and three or more start 15 free spins in which wins pay three times. The bonus can also be bought for 37 times the bet.

Tome of Life is the machine of [Scarab Spin](../scarab-spin/README.md) with other pictures: the same reels, the same lines, the same pay table and the same rules. Only the bonus buy is new.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per reel, five per spin.
3. `stop = floor(float × positions of the reel)`. The first four reels have 30 positions, the fifth has 41.
4. The stop is the position shown in the middle row. The top row shows the position before it and the bottom row the position after it.
5. Every played line pays by the pay table for its symbols from the left. A win in which a wild acts as another symbol is doubled. Healers pay by their number on all fifteen positions.
6. A free spin is the next round of the same bet: it uses the five floats after the floats of the rounds before it, and what it wins is tripled.
7. A bought bonus has no paid spin. Its round 0 is the first of 15 free spins.

The first bet after a rotation has nonce 1. Code: [tome-of-life.mjs](../../provably-fair/tome-of-life.mjs), which takes the machine from [scarab-spin.mjs](../../provably-fair/scarab-spin.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Scarab Spin / Tome of Life". The documentation gives the lengths of the reels and nothing else. The symbols on the reels are read from Stake's calculation page, and the rules, the pay table and the lines from the game, under Game Info.

## The Pay Table

Line wins in bets per line, for equal symbols from the left reel on.

| Symbol | 2 | 3 | 4 | 5 |
|---|---|---|---|---|
| Tome (wild) | 10 | 200 | 2,000 | 10,000 |
| Green Skull, Red Bat | 2 | 25 | 100 | 750 |
| Blue Pendant | | 15 | 100 | 400 |
| Hand | | 10 | 75 | 250 |
| Eye Pendant | | 10 | 50 | 250 |
| Purple Rune | | 10 | 50 | 125 |
| Blue Rune | | 5 | 50 | 100 |
| Aqua Rune, Yellow Rune, Red Rune | | 5 | 25 | 100 |
| Green Rune | 2 | 5 | 25 | 100 |

Healers anywhere on the reels pay 2, 6, 50 and 500 total bets for two, three, four and five. The pay table of the game shows these payouts as multiples of the whole bet on 20 lines, so its numbers for the lines are 20 times smaller. [payouts.json](04-rtp-payouts/payouts.json) names the wins of the session for every entry.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 41 reference cases, the bet history, the reels after every bet, the bet record of each of the 33 bets with every round of the two bonus rounds, Stake's verifier with its calculation for the first bet, the last bet and four rounds of the bonus bets, the reels on Stake's calculation page, the precision test | Passed: the reel stops of all 77 rounds reproduce, Stake's own calculation shows the same bytes, the same floats and the same stops as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window, 1, 20 and 7 lines at a bet amount of 0.1, the price of the bonus, the rules, the pay table and the 20 lines from Game Info, Stake's description | Passed: the reels, the lines and the pay table in the code are the ones Stake shows, and every winning line of the session with its symbol, its number of symbols and its multiplier follows from the code |
| 04-rtp-payouts | The reels, the lines, the pay table with the wins of the session for each entry and the exact RTP | Computed: 97.8267 % by the rules of the game |
| 05-simulation | 10,000,000 simulated bets with their free spins | Passed: one chi-squared test of the stop of each reel against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 164 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-22 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/tome-of-life/02-rng/verify.mjs
node stake/audits/tome-of-life/04-rtp-payouts/rtp.mjs
node stake/audits/tome-of-life/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/tome-of-life/run.mjs` runs them in order.

## The Session of 2026-11-22

- Client seed `fgtomeoflife20261122ah1r`, set before the first bet. Server seed hash before play: `1b6efe70…770b`.
- 33 bets, nonces 1 to 33. 32 were spins of 0.01 USDT: 20 on 20 lines, 4 on one line, 4 on 7 lines and 4 on 13 lines. Bet 33 was a bought bonus on 20 lines at a bet of 0.0002 USDT, for a price of 0.0074 USDT. 5 bets paid the stake or more, 5 paid less than the stake and 23 paid nothing.
- Bet 28, on 7 lines, landed three healers and played 15 free spins, for 21 times the stake in total.
- The bought bonus of bet 33 ran for 30 free spins: its twelfth free spin had three healers and added 15 more. It paid 81.6 bets, 0.01632 USDT, which is 2.21 times its price.
- Revealed server seed after the rotation: `67558e1d…f857`. Its SHA-256 is the hash shown before play. The next hash shown before play, `d51f2d69…d1ea`, became the active hash after the rotation.
- Every bet reproduces. For all 77 rounds our code gives the reel stops Stake's server returned, the same winning lines with the same symbol, the same number of symbols and the same multiplier, the same payout for the healers, the same total and the same number of free spins left.
- For the first bet, the last bet and four rounds of the two bonus bets, Stake's calculation page shows the same bytes, the same floats and the same stops as our code.
- The account balance moved by the payout minus the stake after every bet.

The answer of Stake's server to a bet lists the reel stops of every round and every winning line with its symbol, the number of symbols and its multiplier. It can be read in the network tab of the browser's developer tools. The reference cases hold these values next to what the bet record shows.

## Findings

1. **Tome of Life and Scarab Spin are one machine.** Stake's calculation page lists the same symbols on the same reels for both games, and both games show the same pay table, the same 20 lines and the same rules under Game Info. The same code reproduces the sessions of both.
2. **Free spins can win free spins.** In the bought bonus of bet 33, round 11 had three healers: it paid 18 total bets, three times the 6 of a paid spin, and the free spins left went from 4 to 18. The rules cap a bonus at 180 free spins. A bonus has 16.8 free spins on average, and three or more healers come once in 138 spins.
3. **A bonus round is one bet.** The free spins run under the nonce of the bet that won or bought them. Every free spin is the next round and takes the next five floats. Stake's calculation page has a field for the round and shows the same stops.
4. **The wild doubles, the free spins triple.** A green skull and a wild count as two green skulls and paid 4 bets per line on three lines of bet 4. Two red bats without a wild paid 2 on three lines of bet 8. In free spin 8 of bet 28 two aqua runes and a wild paid 30 bets per line: the 5 for three aqua runes, doubled, tripled.
5. **The healers pay on the total bet, the lines on the bet per line.** Rule 4 of the game says that all wins are multiplied by the bet per line. For the healers that is not what happens: three healers on 7 lines paid 6 times the whole bet (bet 28). A bet on fewer lines has the same RTP: it wins on fewer lines, and each line carries more of the bet.
6. **The highest payout depends on the number of lines.** Five wilds on a line pay 10,000 bets per line. With all 20 lines that is 500 times the bet, and the best paid spin of all 33,210,000 combinations of stops pays 624 times the bet. On a single line five wilds pay 10,000 times the bet.
7. **Stake computes Tome of Life with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `tomeoflifetest` and nonce 1885363, the four bytes stop the first reel at position 6. The first three bytes alone would stop it at position 5. Stake's calculation page shows 6.

## Notes

- A bet record shows the loss in the payout field when less than the stake comes back: a bet of 0.01 at 0.60× is listed with −0.004. The balance moved by −0.004, so the payout was 0.006.
- The bet record of a bought bonus lists the price as the bet, 0.0074, and the multiplier on the price, 2.21×. The rounds of the bonus carry multipliers on the bet of 0.0002.
- The bonus was bought at a bet of 0.0002 so that the purchase stayed below the 0.01 of the other bets. The screenshot of the price at a bet amount of 0.1 shows the dialog only, nothing was bought there.
- Stake's calculation page shows the symbols of the reels dimmed, except the five that are stopped at.
- Stake's description of the game says the bonus can bring "respins up to an impressive 180 times". The rules in the game say that a bonus is capped at 180 free spins.

## Open

- Five wilds on a line in a bonus round: the rules say they are not tripled.
- Four and five healers, and a line of wilds alone. Their payouts are stated in the pay table and were not hit in the session.
