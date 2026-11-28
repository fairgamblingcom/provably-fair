# Rainbet Rock Paper Scissors

Status: audited. The commitment, every house hand, the multipliers, the exact RTP of cashing out after every number of wins and the simulation are checked on one session of 15 bets.

## The Game

The player picks rock, paper or scissors against the house, round by round. Rock beats scissors, scissors beats paper, paper beats rock. A win raises the multiplier, a loss ends the bet, and in manual mode a draw moves the game on without changing the multiplier. The player can cash out after at least one win. The multiplier doubles with every win: 1.96x, 3.92x, 7.84x and so on, up to a maximum of 10,000x. In auto mode a draw pays 0.98x. The game states an RTP of 98.00 % and a maximum payout of 500,000. Bets run from 0.10 to 25,000.

## How a Result Is Computed

1. Round r of a bet (r = 1, 2, 3 and so on, draws included) has its own stream of 32-bit numbers: `HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:r:rock-paper-scissors:step")`.
2. The first number below the largest multiple of 3 under 2^32 is taken modulo 3: 0 is rock, 1 paper, 2 scissors. That is the house hand. Larger numbers are skipped, so every hand has the same chance.
3. After w wins the multiplier is `1.96 × 2^(w − 1)`, at most 10,000x. Cashing out pays the bet times the multiplier.

The first bet on a seed pair has nonce 0. Code: [rock-paper-scissors.mjs](../../provably-fair/rock-paper-scissors.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "Rock Paper Scissors", Current Logic (since 2026-06-12). The multipliers are not in that code; they are shown in the game, see `04-rtp-payouts/multiplier-rule.json`, and they are checked against every multiplier the server sent.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 19 reference cases, the bet history, each of the 15 bets after its round, the bet records of bets 6 to 15, Rainbet's verifier for the first and the last bet, for seed 123 and for a second test input | Passed: all 29 house hands of the session are the hands our code computes, and Rainbet's verifier shows the same house hands for rounds 1 to 10 of all four inputs |
| 03-game-logic | The rules, the game in a private window and the board with the multiplier of each win | Passed: every win, draw, loss and multiplier of the session follows from the hands and the rule above. Three standard screenshots do not apply, because the game has no settings |
| 04-rtp-payouts | The multiplier rule and the exact RTP of cashing out after 1 to 20 wins, with the multiplier cap and the maximum payout | Passed: 98.0000 % for 1 to 13 wins, in manual and in auto mode |
| 05-simulation | 1,000,000 simulated bets | Passed: one chi-squared test of every house hand drawn, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 13 standard screenshots and 38 extras, all 2880×1620; 3 standard screenshots do not apply |
| 09-history | Log of this audit | Started 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node.js and no packages:

```
node rainbet/audits/rock-paper-scissors/02-rng/verify.mjs
node rainbet/audits/rock-paper-scissors/04-rtp-payouts/rtp.mjs
node rainbet/audits/rock-paper-scissors/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `rtp-by-config.csv` and `enumeration.json`. `05-simulation/simulate.mjs` simulates 1,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/rock-paper-scissors/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fgrps2026112740p8`, set by the rotation that ended the Blackjack session. Server seed hash before play: `289eb743…a489`.
- 15 bets of 0.10 in manual mode, nonces 0 to 14, aiming at one to three wins. Six bets were cashed out after one win at 1.96x, nine were lost. The bets had one to five rounds, 29 in all, 13 of them draws.
- Revealed server seed after the rotation: `2b05675b…169e`. Its SHA-256 is the hash shown before play. The next hash shown before play, `89b1bee3…2353`, became the active hash after the rotation.
- The server answers every round with both hands, the result and the multiplier the round pays if won. All of them are the values our code computes, and every payout is the bet times 1.96: 0.196 on 0.10.

