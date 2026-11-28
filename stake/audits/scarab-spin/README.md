# Stake Scarab Spin

Status: audited. The commitment, the random numbers, the reels, the lines, the payouts, a bonus round with 15 free spins and the simulation are checked on one session of 36 bets. The exact RTP by the rules of the game is 97.83 %. Two rules could not be observed in the session and are listed under Open.

## The Game

A slot with five reels and three rows. The player sets the bet amount and the number of lines, from 1 to 20, and the bet is split evenly between the lines. A line pays for two or more equal symbols from the left reel on. King Tut is the wild: he stands for every symbol except the scarab and doubles the win. Scarabs pay anywhere on the reels, and three or more start 15 free spins in which wins pay three times.

[Tome of Life](../tome-of-life/README.md) is the same machine with other pictures: the same reels, the same lines, the same pay table and the same rules.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per reel, five per spin.
3. `stop = floor(float × positions of the reel)`. The first four reels have 30 positions, the fifth has 41.
4. The stop is the position shown in the middle row. The top row shows the position before it and the bottom row the position after it.
5. Every played line pays by the pay table for its symbols from the left. A win in which a wild acts as another symbol is doubled. Scarabs pay by their number on all fifteen positions.
6. A free spin is the next round of the same bet: it uses the five floats after the floats of the rounds before it, and what it wins is tripled.

The first bet after a rotation has nonce 1. Code: [scarab-spin.mjs](../../provably-fair/scarab-spin.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Scarab Spin / Tome of Life". The documentation gives the lengths of the reels and nothing else. The symbols on the reels are read from Stake's calculation page, and the rules, the pay table and the lines from the game, under Game Info.

## The Pay Table

Line wins in bets per line, for equal symbols from the left reel on.

| Symbol | 2 | 3 | 4 | 5 |
|---|---|---|---|---|
| King Tut (wild) | 10 | 200 | 2,000 | 10,000 |
| Yellow Gem, Red Gem | 2 | 25 | 100 | 750 |
| Purple Gem | | 15 | 100 | 400 |
| Green Gem | | 10 | 75 | 250 |
| Blue Coin | | 10 | 50 | 250 |
| Heart | | 10 | 50 | 125 |
| Club | | 5 | 50 | 100 |
| Spade, Diamond, Gold Coin | | 5 | 25 | 100 |
| Cat | 2 | 5 | 25 | 100 |

Scarabs anywhere on the reels pay 2, 6, 50 and 500 total bets for two, three, four and five. The pay table of the game shows these payouts as multiples of the whole bet on 20 lines, so its numbers for the lines are 20 times smaller. [payouts.json](04-rtp-payouts/payouts.json) names the wins of the session for every entry.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 43 reference cases, the bet history, the reels after every bet, the bet record of each of the 36 bets with every round of the bonus, Stake's verifier with its calculation for the first, the last and the bonus bet, the reels on Stake's calculation page, the precision test | Passed: the reel stops of all 51 rounds reproduce, Stake's own calculation shows the same bytes, the same floats and the same stops as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window, 1, 20 and 7 lines at a bet amount of 0.1, the rules, the pay table and the 20 lines from Game Info, each of the 20 lines drawn by the game, Stake's description | Passed: the reels, the lines and the pay table in the code are the ones Stake shows, and every winning line of the session with its symbol, its number of symbols and its multiplier follows from the code |
| 04-rtp-payouts | The reels, the lines, the pay table with the wins of the session for each entry and the exact RTP | Computed: 97.8267 % by the rules of the game, for every number of lines |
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
node stake/audits/scarab-spin/02-rng/verify.mjs
node stake/audits/scarab-spin/04-rtp-payouts/rtp.mjs
node stake/audits/scarab-spin/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/scarab-spin/run.mjs` runs them in order.

## The Session of 2026-11-22

- Client seed `fgscarabspin20261122b5y9`, set before the first bet. Server seed hash before play: `fc2c3233…207c`.
- 36 bets of 0.01 USDT, nonces 1 to 36: 20 on 20 lines, 8 on one line, 4 on 7 lines and 4 on 13 lines. 8 bets paid the stake or more, 6 paid less than the stake and 22 paid nothing. Bet 9 landed three scarabs and played 15 free spins, for 30.25 times the stake in total. Bets 1 to 20 were played shortly after midnight, bets 21 to 36 in the afternoon of the same day, on the same seed pair.
- Revealed server seed after the rotation: `25ad2e56…fc49`. Its SHA-256 is the hash shown before play. The next hash shown before play, `9185c045…6233`, became the active hash after the rotation.
- Every bet reproduces. For all 51 rounds our code gives the reel stops Stake's server returned, the same winning lines with the same symbol, the same number of symbols and the same multiplier, the same payout for the scarabs, the same total and the same number of free spins left.
- For the first bet, the last bet and three rounds of the bonus bet, Stake's calculation page shows the same bytes, the same floats and the same stops as our code.
- The account balance moved by the payout minus the stake after every bet.

The answer of Stake's server to a bet lists the reel stops of every round and every winning line with its symbol, the number of symbols and its multiplier. It can be read in the network tab of the browser's developer tools. The reference cases hold these values next to what the bet record shows.

## Findings

1. **Free spins can win free spins.** The rules cap a bonus at 180 free spins, so three scarabs in a free spin add another 15. No free spin of this session had three scarabs. The session of Tome of Life, the same machine, shows it: a free spin with three scatters paid and the free spins left went from 4 to 18. Without this rule the RTP would be 94.97 %.
2. **A bonus round is one bet.** The free spins run under the nonce of the bet that won them. Round 0 is the paid spin, and every free spin is the next round, which takes the next five floats. Stake's calculation page has a field for the round and shows the same stops. Three or more scarabs come once in 138 spins, and a bonus has 16.8 free spins on average.
3. **The wild doubles, the free spins triple.** Two yellow gems paid 2 bets per line (bet 16). A yellow gem and a wild count as two yellow gems and paid 4 (bet 1). In the free spins of bet 9 two scarabs paid 6 total bets in place of 2, and two cats with two wilds paid 150 bets per line: the 25 for four cats, doubled, tripled.
4. **The scarabs pay on the total bet, the lines on the bet per line.** Rule 4 of the game says that all wins are multiplied by the bet per line. For the scarabs that is not what happens: on one line two scarabs paid twice the whole bet (bet 25). A bet on fewer lines has the same RTP: it wins on fewer lines, and each line carries more of the bet.
5. **The highest payout depends on the number of lines.** Five wilds on a line pay 10,000 bets per line. With all 20 lines that is 500 times the bet, and the best paid spin of all 33,210,000 combinations of stops pays 624 times the bet. On a single line five wilds pay 10,000 times the bet.
6. **About one spin in three pays something, one in five pays the stake or more.** On 20 lines 35.86 % of all paid spins win, and 19.16 % return at least the stake.
7. **Stake computes Scarab Spin with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `scarabspintest` and nonce 3812537, the four bytes stop the first reel at position 6. The first three bytes alone would stop it at position 5. Stake's calculation page shows 6.

## Notes

- A bet record shows the loss in the payout field when less than the stake comes back: a bet of 0.01 at 0.80× is listed with −0.002. The balance moved by −0.002, so the payout was 0.008.
- The bet per line is the bet divided by the lines and is not a round number on 7 or 13 lines. The payout is the bet times the total multiplier, rounded to eight decimals: two red gems on two of 13 lines paid 0.00307692 for a bet of 0.01.
- On the screenshots of the 20 lines the reels show the last spin of the session, and the box with its payout covers the middle of the third reel.
- Stake's calculation page shows the symbols of the reels dimmed, except the five that are stopped at.
- The rules say that of wilds alone and a symbol with wilds only the higher prize is paid on a line, and one prize if they are equal. In free spin 13 of bet 9 two wilds and a cat on line 20 paid the same either way, and Stake listed the win under the cat.

## Open

- Five wilds on a line in a bonus round: the rules say they are not tripled.
- Four and five scarabs, and a line of wilds alone. Their payouts are stated in the pay table and were not hit in the session.
- Line wins of the Club, the Blue Coin and the Purple Gem. This session had no win with these three symbols. The session of Tome of Life had one with each of them on the same reels.
