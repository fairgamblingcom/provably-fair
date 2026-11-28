# Stake Wheel

Status: audited. The commitment, the random numbers, the payout tables, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

A wheel with 10, 20, 30, 40 or 50 segments is spun once. Every segment carries a multiplier, and the payout is the bet amount times the multiplier of the segment the wheel stops on. The player picks the number of segments and one of three risk levels: low, medium or high. Each of the 15 settings has its own table.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. `float = b0/256 + b1/256² + b2/256³ + b3/256⁴` from the first four bytes of the digest
3. `index = floor(float × segments)`
4. The multiplier is the entry at that index in the table of the setting.

The first bet after a rotation has nonce 1. Code: [wheel.mjs](../../provably-fair/wheel.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Wheel". The documentation gives all 15 tables segment by segment, and the code uses them unchanged.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, the wheel and the bet record of each of the 15 bets, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: all 15 bets of the session reproduce, Stake's own calculation shows the same bytes, the same intermediate values and the same segment as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window, at low risk with 10 segments, at high risk with 50 segments, at medium risk with 30 segments, and the multipliers of all 15 settings | Passed: three risk levels, five wheel sizes, multipliers up to 49.5×, and for every multiplier the game states the same number of segments as the documented table has |
| 04-rtp-payouts | The segment counts the game states, the exact chance of every multiplier and the exact RTP of every setting | Passed: RTP 98.999999 % to 99.000000 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the segments against their exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 63 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/wheel/02-rng/verify.mjs
node stake/audits/wheel/04-rtp-payouts/rtp.mjs
node stake/audits/wheel/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/wheel/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgwheel202611216xuk`, set before the first bet. Server seed hash before play: `592b275e…20ef`.
- 15 bets of 0.01 USDT, nonces 1 to 15, three at each of five settings: low risk with 10 segments, medium with 30, high with 10, medium with 50 and high with 50. 5 bets paid out and 10 paid nothing.
- Revealed server seed after the rotation: `253d3d29…9f2b`. Its SHA-256 is the hash shown before play. The next hash shown before play, `0fe024dd…d3eb`, became the active hash after the rotation.
- Every bet reproduces: the multiplier and the payout of all 15. Each bet has a screenshot of the wheel after the spin and its bet record on two screenshots.
- For the first and the last bet Stake's calculation page shows the same bytes, the same float and the same segment as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The RTP is 99 % for every setting.** Over all 15 settings it lies between 98.999999 % and 99.000000 %. The tiny spread comes from the mapping of floats to segments: 2³² is not a multiple of 10, so some segments are reached by one float more than others.
2. **The game and the documentation agree on the tables.** For every multiplier of every setting the game states how many segments carry it, for example 1 of 30 for the 4× at medium risk with 30 segments. All these counts equal the counts in the documented tables.
3. **Stake computes Wheel with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `wheeltest`, nonce 511578, medium risk and 30 segments, the four bytes give 0.400000024587 and segment 12, which pays 1.5×. The first three bytes alone give 0.399999976158 and segment 11, which pays nothing. Stake's calculation page shows segment 12.
4. **Stake pays the multiplier in the table.** All 15 payouts of the session equal 0.01 times the multiplier of the segment our code computes.

## Open

- Coverage of the multipliers. The session paid 1.2× and 1.5×. The other multipliers, up to 49.5×, were not reached.
- The order of the segments on the wheel is only checked through the bets and Stake's calculation page. The game itself does not number its segments.
