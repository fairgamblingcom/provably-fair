# Rainbet Blackjack

Status: audited. The commitment, every card, every payout, the exact RTP of both side bets, the RTP of the main bet under each possible reading of the rules, and the simulation are checked on one session of 15 hands.

## The Game

Blackjack from an 8-deck shoe that is shuffled fresh for every round. Blackjack pays 3:2, insurance 2:1, and the dealer stands on all 17s. The player can hit, stand, double and split; split aces get one card each, and different 10-value cards may be split. Two side bets are offered: Perfect Pairs on the player's first two cards (25:1, 12:1, 6:1) and 21+3 on the player's two cards and the dealer's up card (100:1, 40:1, 30:1, 10:1, 5:1). The rules state an RTP of 99.60 % for the main bet, 95.90 % for Perfect Pairs and 96.30 % for 21+3, a maximum payout of 800,000, main bets from 0.10 to 100,000 and side bets up to 5,000.

## How a Result Is Computed

1. A stream of 32-bit numbers: `HMAC-SHA512(key = serverSeed, message = "clientSeed:nonce:blackjack:step")`, sixteen numbers per step.
2. The shoe holds 416 cards. A card is drawn without replacement: an unbiased number j below the number of cards left picks it, and it is swapped to the end of the remaining shoe (a lazy Fisher-Yates shuffle). The published code draws 16 cards.
3. Card 1 goes to the player, card 2 is the dealer's up card, card 3 goes to the player, card 4 is the dealer's hole card. Then come the player's hits and doubles in order, then the dealer's draws.

The first bet on a seed pair has nonce 0. Code: [blackjack.mjs](../../provably-fair/blackjack.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "Blackjack", Current Logic. That code returns the cards only; the deal order comes from the session, and the payouts from the rules of the game, see `04-rtp-payouts/pay-table.json`.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 19 reference cases, the bet history, each of the 15 hands after it ended, the bet records of hands 1 and 6 to 15, Rainbet's verifier for the first and the last hand, for seed 123 and for a second test input | Passed: every card of the session is the card our code deals at that position, and Rainbet's verifier shows the same cards in the same order for all four inputs |
| 03-game-logic | The rules, the payout tab and the game in a private window | Passed: every result and payout of the session follows from the cards and the rules |
| 04-rtp-payouts | The pay table, the exact RTP of both side bets, and the RTP of the main bet for basic strategy under four readings of the rules | Passed for both side bets. The main bet is computed for basic strategy under four readings of the rules |
| 05-simulation | 1,000,000 simulated rounds | Passed: one chi-squared test of the ranks of the first four cards, and the running RTP of the strategy played in the session, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 13 standard screenshots, 3 marked not applicable (Blackjack has no setting to choose), and 40 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node.js and no packages:

```
node rainbet/audits/blackjack/02-rng/verify.mjs
node rainbet/audits/blackjack/04-rtp-payouts/rtp.mjs
node rainbet/audits/blackjack/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `rtp-by-bet.csv` and `enumeration.json`. `05-simulation/simulate.mjs` simulates 1,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/blackjack/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fgblackjack20261127meve`, set by the rotation that ended the War session. Server seed hash before play: `10e3a810…aff5`.
- 15 hands of 0.10, nonces 0 to 14, played with a simple fixed strategy. Seven hands won, eight lost; hand 7 doubled on 10 and won 0.40 on a stake of 0.20. No hand split, pushed or had a blackjack.
- In hand 3 the dealer showed an ace. Insurance was offered and declined, the dealer had no blackjack, and the hand stood on 20 and won.
- Revealed server seed after the rotation: `419ca2a8…95f3`. Its SHA-256 is the hash shown before play. The next hash shown before play, `289eb743…a489`, became the active hash after the rotation.
- The server sends every card of both hands. All of them are the cards our code deals at those positions; no hand used more than 7 cards.

## The RTP of Every Bet

| Bet | RTP | Stated |
|---|---|---|
| Main bet, basic strategy, double after split, resplit to 4 hands | 99.5673 % | |
| Main bet, basic strategy, double after split, no resplit | 99.5123 % | |
| Main bet, basic strategy, no double after split, resplit to 4 hands | 99.4259 % | |
| Main bet, basic strategy, no double after split, no resplit | 99.3909 % | |
| Perfect Pairs | 95.9036 % (398/415) | 95.90 % |
| 21+3, ace high or low in a straight | 96.2961 % | 96.30 % |

The main bet assumes 8 decks, a fresh shoe every round, dealer stands on soft 17, blackjack 3:2, the dealer checks for blackjack with an ace or a 10 up, double on any two cards and insurance never taken. The values without resplit are exact; the gain from resplitting comes from a simulation of 32 billion rounds that agrees with the exact values to 0.0005 points. Playing each hand perfectly for its exact cards adds only 0.0019 points. Method and sources: `04-rtp-payouts/rtp-main.json`, `bjca.c` and `bjsim.c`. The side bets are computed exactly by `04-rtp-payouts/rtp.mjs`.

## Open

- Whether double after split and resplits are allowed, and whether the dealer checks for blackjack with a 10 up.
- How the server deals a round that needs more than 16 cards.
