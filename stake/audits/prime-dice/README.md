# Stake Prime Dice

Status: audited. The commitment, the random numbers, the win rules, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

The roll is a number from 0.00 to 100.00 in steps of 0.01, so there are 10,001 possible rolls, the same roll as in Stake Dice. The player bets on where it lands, in one of three ways. Roll Between A and B wins when the roll is above A and below B. Roll Outside A and B wins when it is below A or above B. Roll Between Two takes two such ranges and wins inside either. Stake states the win chance as the number of winning rolls divided by 100, in percent, and pays 99 divided by that chance.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. `float = b0/256 + b1/256² + b2/256³ + b3/256⁴` from the first four bytes of the digest
3. `roll = floor(float × 10001) / 100`

The first bet after a rotation has nonce 1. Code: [prime-dice.mjs](../../provably-fair/prime-dice.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Primedice". The documentation gives the roll and not the win rules. The rules in the code are taken from the win chance the game states for every setting.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, each of the 15 bets after its roll and on its bet record, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: all 15 bets of the session reproduce, Stake's own calculation shows the same bytes and the same intermediate values as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window, at win chance 98 %, at 0.01 % and at 52.22 %, the limit of 98 % being enforced, and the two other ways to bet | Passed: win chance runs from 0.01 % to 98 %, the multiplier from 1.0102× to 9,900× |
| 04-rtp-payouts | The win rules, the payout rule and the exact RTP of 17 configurations over all 2³² inputs | Passed: RTP 98.9900 % to 98.9902 % |
| 05-simulation | 10,000,000 simulated rolls | Passed: one chi-squared test of all 10,001 rolls against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 51 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/prime-dice/02-rng/verify.mjs
node stake/audits/prime-dice/04-rtp-payouts/rtp.mjs
node stake/audits/prime-dice/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/prime-dice/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgprimedice20261121njav`, set before the first bet. Server seed hash before play: `836f40f9…0a8a`.
- 15 bets of 0.01 USDT, nonces 1 to 15, three at each of five settings: Roll Between 25.00 and 75.00, Roll Outside 25.00 and 75.01, Roll Between Two with 12.50 and 37.50 and with 62.51 and 87.51, Roll Between 10.00 and 62.23, Roll Outside 45.00 and 55.00. 9 bets won and 6 lost.
- Revealed server seed after the rotation: `3bcfa211…a075`. Its SHA-256 is the hash shown before play. The next hash shown before play, `4f13dcf8…8596`, became the active hash after the rotation.
- Every bet reproduces: the roll, win or loss, the win chance and the multiplier the game stated, and the payout for all 15. The roll and the setting of every bet are on its screenshot and on its bet record.
- For the first and the last bet Stake's calculation page shows the same bytes, the same float and the same roll as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **A roll equal to a target loses in all three ways to bet.** This follows from the win chance the game states: every chance read in the session is the number of rolls strictly inside, or strictly outside, the targets. No bet of the session rolled exactly a target, so the rule is not shown on a real bet.
2. **The mapping from random bytes to rolls is almost perfectly even.** Of the 10,001 rolls, 7,843 are produced by 429,454 of the 2³² possible inputs and 2,158 by 429,453. No roll is more than 0.0003 % likelier than another.
3. **Stake computes Prime Dice with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `primedicetest`, nonce 4214, the four bytes give 84.25 and the first three alone would give 84.24. Stake's calculation page shows 84.25.
4. **Stake pays the exact multiplier, not the one it displays.** At win chance 52.22 % the game shows 1.8958×. A bet of 0.01 USDT paid 0.01895825, which is 0.01 × 99 / 52.22. With the displayed multiplier it would have been 0.01895800. At 49.99 % the payout was 0.01980396 and at 49.98 % 0.01980792.

## Open

- A bet whose roll equals a target (finding 1).
- Multipliers above 1.98×. The session paid 1.10×, 1.8958×, 1.9804× and 1.9808×.
