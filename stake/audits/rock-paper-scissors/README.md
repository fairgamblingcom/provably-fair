# Stake Rock Paper Scissors

Status: audited. The commitment, the random numbers, the multiplier rule, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

The player plays rock, paper or scissors against the house, round after round. A win doubles the multiplier, a draw leaves it as it is, and a loss ends the game and pays nothing. The player can cash out after any round that was not lost. The game has no settings.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per round of the game.
3. The house plays `floor(float × 3)`: 0 rock, 1 paper, 2 scissors.
4. After `n` wins the multiplier is `0.98 × 2ⁿ`.

The first bet after a rotation has nonce 1. Code: [rock-paper-scissors.mjs](../../provably-fair/rock-paper-scissors.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Rock Paper Scissors". The documentation does not give the multiplier. The game shows the ladder of multipliers.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, the game and the bet record of each of the 15 bets, the multiplier after every round, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: the outcome of all 30 rounds reproduces, Stake's own calculation shows the same bytes, the same floats and the same hands of the house as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window, with the ladder of multipliers | Three standard screenshots do not apply, because the game has no settings before the bet |
| 04-rtp-payouts | The ladder, the exact chance and RTP of cashing out after 1 to 15 wins | Passed: RTP 97.999999 % to 98.000001 % |
| 05-simulation | 10,000,000 simulated games | Passed: one chi-squared test of the hands of the house against their exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 13 standard screenshots and 67 extras, all 2880×1620. Three standard screenshots do not apply |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/rock-paper-scissors/02-rng/verify.mjs
node stake/audits/rock-paper-scissors/04-rtp-payouts/rtp.mjs
node stake/audits/rock-paper-scissors/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/rock-paper-scissors/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgrockpaperscissors202611214yzk`, set before the first bet. Server seed hash before play: `49807a9e…eaf2`.
- 15 bets of 0.01 USDT, nonces 1 to 15, with one to three planned wins. 30 rounds were played: 9 wins, 10 draws and 11 losses. 4 games were cashed out, three after one win and one after three wins.
- Revealed server seed after the rotation: `6aeb9904…a4c4`. Its SHA-256 is the hash shown before play. The next hash shown before play, `23e25c01…68b9`, became the active hash after the rotation.
- Every round reproduces: the outcome of all 30 rounds is the outcome of the player's pick against the hand our code computes for the house. The payout matches for all 15 bets.
- The multiplier after every round is on screenshots: 1.96×, 3.92× and 7.84× after one, two and three wins, and unchanged after a draw.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same hands of the house as our code.
- The account balance moved by the payout minus the bet after every bet.

## Findings

1. **The RTP is 98 % at every step.** The multiplier after `n` wins is `0.98 × 2ⁿ`. A draw is played again, so of the rounds that decide, half are won. Cashing out early or late does not change the return. The house edge is 2 %.
2. **A draw costs nothing and gains nothing.** After a draw the multiplier and the profit stay as they were. Bet 2 was drawn three times before it was won and paid 1.96×.
3. **The hands of the house are almost perfectly even.** Rock is produced by 1,431,655,766 of the 2³² floats, paper and scissors by 1,431,655,765 each. The RTP moves by less than 0.000001 percentage points with the player's picks.
4. **Stake computes Rock Paper Scissors with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `rpstest` and nonce 1487290, the four bytes give 0.333333351882 and the house plays paper in the first round. The first three bytes alone give 0.333333313465 and rock. Stake's calculation page shows paper.
5. **Stake pays the multiplier it shows.** The four cash-outs paid 0.0196 three times and 0.0784 once on a bet of 0.01.

## Open

- Coverage of the multiplier steps. The session showed and paid the steps up to 7.84×. The steps from 15.68× to 32,112.64× are on the ladder but were not reached.
