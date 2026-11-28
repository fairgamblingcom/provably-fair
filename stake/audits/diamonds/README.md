# Stake Diamonds

Status: audited. The commitment, the random numbers, the payout rows, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

Five gems are dealt, each one of seven kinds. The payout depends on how the five gems group, like a poker hand without suits: five of a kind, four of a kind, full house, three of a kind, two pairs, one pair or five different gems. The game has no settings.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per gem, five in total.
3. `gem = floor(float × 7)`: 0 green, 1 purple, 2 yellow, 3 red, 4 cyan, 5 pink, 6 blue.
4. The payout is the bet amount times the multiplier of the way the five gems group.

The first bet after a rotation has nonce 1. Code: [diamonds.mjs](../../provably-fair/diamonds.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Diamonds". The documentation does not give the multipliers. The seven payout rows in the code are read from the game, one screenshot each.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, the gems and the bet record of each of the 15 bets, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: all 15 bets of the session reproduce with all five gems in their order, Stake's own calculation shows the same bytes, the same intermediate values and the same gems as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window and the seven payout rows with the chance the game states for each | Passed: the chance the game states for every row is the exact chance, rounded to two decimals. Three standard screenshots do not apply, because the game has no settings |
| 04-rtp-payouts | The seven payout rows, the exact chance of each and the exact RTP | Passed: RTP 98.292378 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the gem at each of the five positions against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 13 standard screenshots and 55 extras, all 2880×1620. Three standard screenshots do not apply |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/diamonds/02-rng/verify.mjs
node stake/audits/diamonds/04-rtp-payouts/rtp.mjs
node stake/audits/diamonds/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/diamonds/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgdiamonds202611212e4y`, set before the first bet. Server seed hash before play: `cdc8c7c0…e14d`.
- 15 bets of 0.01 USDT, nonces 1 to 15. The results: 9 times one pair, 3 times two pairs, 2 times three of a kind and 1 full house.
- Revealed server seed after the rotation: `76eb56db…c14b`. Its SHA-256 is the hash shown before play. The next hash shown before play, `ee8ee98d…1cb6`, became the active hash after the rotation.
- Every bet reproduces. There is one screenshot per bet with the five gems: all 75 gems are the gems our code computes from the seed, in the same order. The multiplier and the payout match for all 15.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same gems as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The RTP is 98.29 %.** Of the 16,807 possible hands, 7 are five of a kind (50×), 210 four of a kind (5×), 420 a full house (4×), 2,100 three of a kind (3×), 3,150 two pairs (2×), 8,400 one pair (0.1×) and 2,520 five different gems (0×). That returns 98.292378 % of the stake, which is a house edge of 1.71 %.
2. **One pair is a loss.** Half of all hands are one pair. It pays 0.1×, so the player gets back a tenth of the bet.
3. **The gems are almost perfectly even.** Four of the seven gems are produced by 613,566,757 of the 2³² floats and three by 613,566,756. No gem is more than 0.0000002 % likelier than another.
4. **The chance the game states is the exact chance.** For every payout row the game states the chance in percent, and each value is the exact chance rounded to two decimals, for example 49.98 % for one pair.
5. **Stake computes Diamonds with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `diamondstest` and nonce 541939, the four bytes give 0.285714313155 and make the first gem yellow. The first three bytes alone give 0.285714268684 and would make it purple, which would turn five different gems into one pair. Stake's calculation page shows yellow.
6. **Stake pays the multiplier of the row.** All 15 payouts of the session equal 0.01 times the multiplier our code computes.

## Notes

The gem that Stake's documentation and calculation page call pink is named orange in the game's own page code. It is the same gem, number 5.

## Open

- Coverage of the payout rows. The session reached four of the seven rows. Four of a kind, five of a kind and five different gems were not dealt.
