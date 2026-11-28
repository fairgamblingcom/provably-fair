# Rainbet Coinflip

Status: audited. The commitment, the coins, the payouts, the limits, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

Classic mode: one coin, the player bets on heads or tails, and a correct call pays 1.96 times the bet. Target mode: the player picks 1 to 20 coins, a side and a minimum count of that side. The bet wins when at least that many coins show the side, and it pays the shown multiplier, which is 0.98 divided by the chance, cut off after four decimals. The game allows a chance of at most 75 %. Bets run from 0.10 to 10,000, and the game states an RTP of 98.00 %.

## How a Result Is Computed

1. A stream of 32-bit numbers: `HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:coinflip:step")`, each digest cut into eight numbers.
2. Each coin is one bit, read from the most significant bit of each number on: 0 is tails, 1 is heads. 20 coins use the first 20 bits of the first number.

The first bet on a seed pair has nonce 0. Code: [coinflip.mjs](../../provably-fair/coinflip.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "Coinflip", Current Logic. The verifier code produces the coins; the payout rule is read from the game.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, each of the 15 bets after its round, the bet records of bets 6 to 15, Rainbet's verifier for the first and the last bet, for seed 123 and for the precision test | Passed: every coin of the 15 bets reproduces and is the coin the server sent, and Rainbet's verifier shows the same 20 coins as our code for all four inputs |
| 03-game-logic | The rules, the game in a private window, the lowest and the highest multiplier and an odd one | Passed: the multiplier of every setting is 0.98 divided by the chance, cut off after four decimals |
| 04-rtp-payouts | The payout rule, the limits and the exact RTP of all 127 settings | Computed: the exact RTP of all 127 settings |
| 05-simulation | 1,000,000 rounds of 20 coins | Passed: one chi-squared test of the number of heads against the binomial distribution, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 38 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node.js and no packages:

```
node rainbet/audits/coinflip/02-rng/verify.mjs
node rainbet/audits/coinflip/04-rtp-payouts/rtp.mjs
node rainbet/audits/coinflip/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `rtp-by-config.csv` and `enumeration.json`. `05-simulation/simulate.mjs` simulates 1,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/coinflip/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fgcoinflip202611272toc`, set by the rotation that ended the Limbo session. Server seed hash before play: `775ab961…c5f0`.
- 15 bets of 0.10, nonces 0 to 14: four in classic mode (heads, tails, heads, tails), eleven in target mode on tails with 2 to 20 coins and minimums from 1 to 12. 5 bets won, 10 lost.
- Revealed server seed after the rotation: `4ef14f6e…b49b`. Its SHA-256 is the hash shown before play. The next hash shown before play, `52e58938…46d0`, became the active hash after the rotation.
- The server sends every coin of a bet and the payout. All coins are the bits our code reads, and every win and loss follows from them.
- The first bet was placed by the Heads button, which in classic mode places the bet at once. Its result, 1.96× on heads, is on its screenshot and in the verifier.

