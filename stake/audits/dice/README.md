# Stake Dice

Status: audited. The commitment, the random numbers, the payout rule, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

The player picks a target and a direction. Roll Under T wins when the roll is below T, Roll Over T wins when it is above T. The roll is a number from 0.00 to 100.00 in steps of 0.01, so there are 10,001 possible rolls. Stake states the win chance as T (under) or 100 − T (over) in percent and pays 99 divided by that chance.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. `float = b0/256 + b1/256² + b2/256³ + b3/256⁴` from the first four bytes of the digest
3. `roll = floor(float × 10001) / 100`

The first bet after a rotation has nonce 1. Code: [dice.mjs](../../provably-fair/dice.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Dice Roll".

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, the bet records of 8 bets, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: all 15 bets of the session reproduce, Stake's own calculation shows the same bytes and the same intermediate values as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game at its default, at win chance 98 %, at 0.01 % and at 52.23 %, and both limits being enforced | Passed: win chance runs from 0.01 % to 98 %, the multiplier from 1.0102× to 9,900×, and values outside are rejected |
| 04-rtp-payouts | Payout rule, exact RTP of 13 configurations over all 2³² inputs | Passed: RTP 98.9899 % to 98.9902 % |
| 05-simulation | 10,000,000 simulated rolls | Passed: one chi-squared test of all 10,001 rolls against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 21 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-20 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/dice/02-rng/verify.mjs
node stake/audits/dice/04-rtp-payouts/rtp.mjs
node stake/audits/dice/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/dice/run.mjs` runs them in order.

## The Session of 2026-11-20

- Client seed `fgdice20261120q9ce`, set before the first bet. Server seed hash before play: `95013b71…5400`.
- 15 bets of 0.01 USDT, nonces 1 to 15, at five settings: Roll Over 2.00, 47.77, 50.50 and 90.00, and Roll Under 75.00.
- Revealed server seed after the rotation: `03e89371…4445`. Its SHA-256 is the hash shown before play.
- Every bet reproduces: the roll, win or loss and the payout for all 15.
- The roll and the setting of 10 bets are on their bet records. For the other 5 the roll is on a screenshot of the game, and the setting follows the order in which the session was played.

## Findings

1. **The mapping from random bytes to rolls is almost perfectly even.** Of the 10,001 rolls, 7,843 are produced by 429,454 of the 2³² possible inputs and 2,158 by 429,453. No roll is more than 0.0003 % likelier than another.
2. **Stake computes Dice with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `dicetest`, nonce 5368, the four bytes give 79.10 and the first three alone would give 79.09. Stake's calculation page shows 79.10.
3. **Stake pays the exact multiplier, not the one it displays.** At win chance 52.23 % the game shows 1.8955×. A bet of 0.01 USDT paid 0.01895462, which is 0.01 × 99 / 52.23. With the displayed multiplier it would have been 0.01895500. The profit preview behaves the same way at 98 % and at 52.23 %.

