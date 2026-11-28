# Rainbet Roulette

Status: audited. The commitment, the draw, the payouts, the exact RTP of every kind of bet and the simulation are checked on one session of 15 bets.

## The Game

European roulette with one zero: the ball lands on one of 37 pockets, 0 to 36. The player places chips on the table: single numbers, splits, streets, corners, six lines, the zero bets (zero split, zero trio, first four), dozens, columns, red or black, odd or even, low or high. Several bets can share one round, and each pays on its own. The game states an RTP of 97.30 % and a maximum payout of 360,000. Bets run from 0.10 to 10,000.

## How a Result Is Computed

1. A stream of 32-bit numbers: `HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:roulette:step")`.
2. The first number below 4,294,967,281, the largest multiple of 37 under 2^32, is taken modulo 37. That is the winning pocket. Larger numbers are skipped, so every pocket has the same chance.
3. Every bet on the table that covers the pocket pays its multiplier: 36x for a single number, 18x for two numbers, 12x for three, 9x for four, 6x for six, 3x for a dozen or a column, 2x for the even-money bets.

The first bet on a seed pair has nonce 0. Code: [roulette.mjs](../../provably-fair/roulette.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "Roulette", Current Logic. The payouts are not in that code; they are read from the rules of the game, see `04-rtp-payouts/pay-table.json`.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, each of the 15 bets after its spin, the bet records of bets 6 to 15, Rainbet's verifier for the first and the last bet, for seed 123 and for a second test input | Passed: all 15 winning numbers are the numbers our code computes, and Rainbet's verifier shows the same pockets as our code |
| 03-game-logic | The rules and the payouts, the game in a private window, the table, the custom chip, an even-money bet, a single number and a corner | Passed: every win and loss of the session follows from the winning number and the chip |
| 04-rtp-payouts | The payout of every kind of bet and its exact RTP | Passed: all 20 kinds of bet return 36/37 = 97.2973 % |
| 05-simulation | 1,000,000 simulated spins | Passed: one chi-squared test of the 37 pockets, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 41 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node.js and no packages:

```
node rainbet/audits/roulette/02-rng/verify.mjs
node rainbet/audits/roulette/04-rtp-payouts/rtp.mjs
node rainbet/audits/roulette/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `rtp-by-bet.csv` and `enumeration.json`. `05-simulation/simulate.mjs` simulates 1,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/roulette/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fgroulette20261127ld6q`, set by the rotation that ended the Plinko session. Server seed hash before play: `b5b960ff…70f5`.
- 15 bets of one 0.10 chip each, nonces 0 to 14: red, black, even, odd, low, high, the three dozens, the three columns and the single numbers 17, 0 and 32.
- Revealed server seed after the rotation: `ca9597e2…bc11`. Its SHA-256 is the hash shown before play. The next hash shown before play, `fce2533e…8013`, became the active hash after the rotation.
- The server sends the winning number, the bets and which of them won. All 15 numbers are the ones our code computes: 9, 36, 21, 3, 22, 4, 35, 4, 19, 25, 27, 13, 25, 6, 26. Red, odd and three column bets won and paid 2x and 3x; the other ten lost.

