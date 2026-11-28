# Rainbet Keno

Status: audited. The commitment, the random numbers, all 50 pay tables, the payouts, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

The player picks 1 to 10 numbers and a difficulty: Classic, Low, Medium and High on a board of 40 numbers, Extreme on 56. 10 numbers are drawn. The pay table under the board gives the multiplier for each number of hits. The game states an RTP of 99.00 % for Classic, Low, Medium and High and 98.00 % for Extreme. Bets run from 0.10 to 4,000.

## How a Result Is Computed

1. A stream of 32-bit numbers: `HMAC-SHA512(key = serverSeed, message = "clientSeed:nonce:keno:step")`, each digest cut into sixteen numbers.
2. A partial Fisher-Yates shuffle from the end of the board 1 to N: for i from N − 1 down to N − 10, an unbiased position j from 0 to i is drawn from the stream (numbers that would favour some positions are skipped) and positions i and j are swapped.
3. The drawn numbers are the last 10 positions of the board.

The first bet on a seed pair has nonce 0. Code: [keno.mjs](../../provably-fair/keno.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "Keno", Current Logic. The pay tables are not in the code; they are read from the game, see `04-rtp-payouts/pay-tables.json`.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 19 reference cases, the bet history, each of the 15 bets after its round, the bet records of bets 6 to 15, Rainbet's verifier for the first and the last bet, for seed 123 and for the precision test | Passed: all 150 drawn numbers of the session are the numbers the server sent, in the same order, and Rainbet's verifier marks the same numbers as our code for all four inputs |
| 03-game-logic | The rules, the game in a private window, the pay tables of all 5 difficulties for 1 to 10 numbers, the lowest, the highest and an odd table | Passed: every payout of the session is the multiplier of its table for its number of hits |
| 04-rtp-payouts | The 50 pay tables and the exact RTP of each | Computed: the exact RTP of all 50 pay tables |
| 05-simulation | 1,000,000 simulated draws | Passed: one chi-squared test of how often each number is drawn, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 87 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node.js and no packages:

```
node rainbet/audits/keno/02-rng/verify.mjs
node rainbet/audits/keno/04-rtp-payouts/rtp.mjs
node rainbet/audits/keno/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `rtp-by-config.csv` and `enumeration.json`. `05-simulation/simulate.mjs` simulates 1,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/keno/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fgkeno20261127e19f`, set by the rotation that ended the Coinflip session. Server seed hash before play: `52e58938…46d0`.
- 15 bets of 0.10, nonces 0 to 14, three on each difficulty, with 1 to 10 picked numbers. 5 bets won (0.28, 0.10, 0.20, 0.14 and 0.549), 10 lost.
- Revealed server seed after the rotation: `83ed414f…27e1`. Its SHA-256 is the hash shown before play. The next hash shown before play, `259e9f18…2082`, became the active hash after the rotation.
- The server sends the 10 drawn numbers and the payout with every bet. For 14 bets the drawn numbers are exactly the numbers our code computes, in the same order. For bet 7 the logged answer was the error message of another request; its loss with one hit follows from the bet record and the balance.

