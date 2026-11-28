# Stake Chicken

Status: audited. The commitment, the random numbers, the multiplier ladders, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

A chicken crosses a road one step at a time. Every step raises the multiplier, and the player can cash out after any step. One step, the death point, ends the round and pays nothing. The difficulty sets how early that tends to happen: easy, medium, hard or expert. The death point is fixed when the bet is placed, and the bet record shows it after the round.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per death position: 1 on easy, 3 on medium, 5 on hard, 10 on expert.
3. The positions 1 to 20 form a pool. For every float: `index = floor(float × positions left)`, the position at that index becomes a death position and leaves the pool.
4. The death point is the lowest death position. The chicken survives every step before it.
5. After `k` steps with `m` death positions the multiplier is `0.98 × C(20, k) / C(20 − m, k)`.

The first bet after a rotation has nonce 1. Code: [chicken.mjs](../../provably-fair/chicken.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), sections "Chicken" and "Shuffle of Game Events". The documentation does not give the multiplier or the number of death positions per difficulty. The game shows the whole ladder of multipliers for every difficulty, and Stake's calculation page names the death positions per difficulty.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, the bet record with the death point for each of the 15 bets, the multiplier after every step, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: the death point of all 15 rounds reproduces, Stake's own calculation shows the same bytes, the same floats and the same death positions as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window, at easy, expert and hard difficulty, and the ladder of every difficulty | Passed: four difficulties, up to 19, 17, 15 and 10 steps, multipliers from 1.03× to 181,060.88× |
| 04-rtp-payouts | The four ladders with all 61 steps, the exact chance and RTP of cashing out at every step | Passed: every step of the ladders equals the rule written with two decimals, RTP 97.999999 % to 98.000001 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of every draw against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 96 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/chicken/02-rng/verify.mjs
node stake/audits/chicken/04-rtp-payouts/rtp.mjs
node stake/audits/chicken/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/chicken/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgchicken20261121cjiu`, set before the first bet. Server seed hash before play: `f098cc77…2b59`.
- 15 bets of 0.01 USDT, nonces 1 to 15: 3 on easy, 4 on medium, 4 on hard and 4 on expert, with 1 to 10 planned steps. 8 rounds were cashed out and 7 ended on the death point.
- Revealed server seed after the rotation: `75fcfdec…0d7d`. Its SHA-256 is the hash shown before play. The next hash shown before play, `b463457a…910c`, became the active hash after the rotation.
- Every round reproduces. The bet record of every bet shows the difficulty and the death point, and all 15 are the death points our code computes from the seed. The number of steps survived and the payout match for all 15.
- The multiplier and the profit after every step are on screenshots, 44 steps in total with 18 different multipliers from 1.03× to 4.14×.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same death positions as our code.
- The account balance moved by the payout minus the bet after every bet.

## Findings

1. **The RTP is 98 % at every step of every ladder.** Over all 61 steps it lies between 97.999999 % and 98.000001 %. Cashing out early or late and the choice of difficulty do not change the return. The house edge is 2 %.
2. **The ladder the game shows is the rule, written with two decimals.** All 61 multipliers on the four ladders equal `0.98 × C(20, k) / C(20 − m, k)` with two decimals.
3. **Stake pays the exact multiplier, not the one on the ladder.** After two steps on hard the ladder shows 1.77×. The game showed a profit of 0.00773333 on a bet of 0.01 and paid 0.01773333, which is 0.01 × 1.773333…. With the value on the ladder it would have been 0.0177.
4. **Stake computes Chicken with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `chickentest`, nonce 830306 and difficulty easy, the four bytes give 0.050000003306 and death point 2. The first three bytes alone give 0.049999952316 and death point 1. Stake's calculation page shows 2.

## Open

- Coverage of the multipliers. The session showed 18 of the 61 steps and paid 8 of them. The others, up to 181,060.88× for 10 steps on expert, are on the ladders but were not reached.
