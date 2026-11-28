# Rainbet Hilo

Status: audited. The commitment, every card, every multiplier and win chance the server offered, the RTP of every first guess, bounds for longer games and the simulation are checked on one session of 15 bets.

## The Game

A card is on the table. The player guesses whether the next card is higher or the same, or lower or the same; on an ace the choices are higher or same, on a king lower or same. A right guess multiplies the multiplier, a wrong guess loses the bet, and the player can cash out after any right guess. Up to 10 cards per bet can be skipped. Aces are low, kings high. The game states an RTP of 96.00 % and a maximum payout of 500,000. Bets run from 0.10 to 50,000.

## How a Result Is Computed

1. Round r of a bet (r = 1, 2, 3 and so on, a skip counts as a round) draws one card from a full deck of 52: `HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:r:hilo:step")`, the first 32-bit number below the largest multiple of 52 under 2^32, modulo 52. The deck is ordered clubs, diamonds, hearts, spades, each from ace to king. Every round has a full deck, so cards repeat.
2. The start card is not drawn from the seeds. It is the last card of the previous bet, or a card the page picks before the first bet. The player sees it before betting.
3. A guess that wins with d of the 13 ranks has the fair factor 13 / d. The first guess pays 0.96 × 13 / d, every later guess multiplies the current multiplier by 13 / d. After each guess the multiplier is rounded half up to two decimals. A skip keeps the multiplier.

The first bet on a seed pair has nonce 0. Code: [hilo.mjs](../../provably-fair/hilo.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "Hilo", Current Logic. The multipliers are not in that code; the rule above is the one in the game's own code and is checked against every multiplier the server sent.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 19 reference cases, the bet history, each of the 15 bets after its round, the bet records of bets 6 to 15, Rainbet's verifier for the first and the last bet, for seed 123 and for a second test input | Passed: all 27 cards drawn in the session (5 of them skipped) are the cards our code computes, and Rainbet's verifier shows the same cards |
| 03-game-logic | The rules and the game in a private window | Passed: every multiplier of the session and all 38 pairs of options the server offered (multiplier and win chance) match the rule above |
| 04-rtp-payouts | The multiplier and RTP of every first guess, bounds for up to four guesses, the effect of the maximum payout | Computed: the RTP of every first guess and bounds for up to four guesses |
| 05-simulation | 1,000,000 simulated rounds | Passed: one chi-squared test of the 52 cards, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 13 standard screenshots, 3 marked not applicable (Hilo has no setting to choose), and 37 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node.js and no packages:

```
node rainbet/audits/hilo/02-rng/verify.mjs
node rainbet/audits/hilo/04-rtp-payouts/rtp.mjs
node rainbet/audits/hilo/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `first-guess.csv` and `enumeration.json`. `05-simulation/simulate.mjs` simulates 1,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/hilo/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fghilo202611270zsa`, set by the rotation that ended the Chicken Cross session. Server seed hash before play: `fae0c987…e00e`.
- 15 bets of 0.10, nonces 0 to 14, one to three guesses each, with five skips. Twelve rounds were cashed out (1.04x to 2.54x), three were lost.
- Revealed server seed after the rotation: `cc31a7fd…30df`. Its SHA-256 is the hash shown before play. The next hash shown before play, `fd4267dc…f636`, became the active hash after the rotation.
- The server sends every card, the multiplier after every guess and the two options for the next guess with their multiplier and win chance. All of them are the values our code computes.

## Open

- Whether the game ends a round by itself when the payout reaches 500,000.
