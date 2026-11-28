# Rainbet War

Status: audited. The commitment, every card, every payout, the exact chances of the tie chains, the exact RTP of the main bet and both side bets, and the simulation are checked on one session of 15 bets.

## The Game

Casino War from an 8-deck shoe. The player and the dealer get one card each, and the higher card wins; aces are high. A win pays 1:1. On a tie the player either surrenders, losing half the bet, or goes to war by adding a raise equal to the main bet. After a war the player wins 1:1 on the main bet and gets the raise back, or loses both. Four ties in a row pay 10:1 on the main bet and end the round. Two side bets pay on ties: Tie pays by the number of ties in a row, Coloured Tie by the number of ties where both cards also share a colour. The rules state an RTP of 96.56 % for the main bet, 95.32 % for Tie and 95.33 % for Coloured Tie, a maximum payout of 1,100,000, main bets from 0.10 to 100,000 and side bets up to 10,000.

## How a Result Is Computed

1. A stream of 32-bit numbers: `HMAC-SHA512(key = serverSeed, message = "clientSeed:nonce:war:step")`, sixteen numbers per step.
2. Every round starts from a fresh 8-deck shoe of 416 cards. 26 cards are drawn without replacement: an unbiased number j below the number of cards left picks the card, which is swapped to the end of the remaining shoe (a lazy Fisher-Yates shuffle).
3. Card 1 goes to the player and card 2 to the dealer. Each war uses the next 8 cards: three burned cards and the war card for the player, then three burned cards and the war card for the dealer. 2 + 3 × 8 = 26, so the 26 cards cover the first deal and three wars, which is where the fourth tie ends the round.

The first bet on a seed pair has nonce 0. Code: [war.mjs](../../provably-fair/war.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "War", Current Logic. That code returns the 26 cards only; the deal order comes from the session, and the payouts from the rules of the game, see `04-rtp-payouts/pay-table.json`.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 19 reference cases, the bet history, each of the 15 bets after its round, bet 5 after its war, the bet records of bets 6 to 15, Rainbet's verifier for the first and the last bet, for seed 123 and for a second test input | Passed: every card of the session, burned cards included, is the card our code deals at that position, and Rainbet's verifier shows the same cards in the same order for all four inputs |
| 03-game-logic | The rules, the payout tab, the table and the game in a private window | Passed: every payout of the session follows from the cards and the rules |
| 04-rtp-payouts | The pay table, the exact chances of one to four ties and the exact RTP of the main bet and both side bets | Passed: the main bet and both side bets match the stated RTPs |
| 05-simulation | 1,000,000 simulated rounds | Passed: one chi-squared test of the first deal (player higher, dealer higher, tie) against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 13 standard screenshots, 3 marked not applicable (War has no setting to choose), and 40 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node.js and no packages:

```
node rainbet/audits/war/02-rng/verify.mjs
node rainbet/audits/war/04-rtp-payouts/rtp.mjs
node rainbet/audits/war/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `enumeration.json` and `rtp-by-bet.csv`. `05-simulation/simulate.mjs` simulates 1,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/war/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fgwar20261127hb9v`, set by the rotation that ended the Baccarat session. Server seed hash before play: `75d0da99…c2be`.
- 15 rounds with a main bet of 0.10, nonces 0 to 14, always going to war on a tie. Eight rounds were won, five lost, and two tied.
- Bet 5 tied with 5♦ against 5♣ and went to war: burned 2♥ 9♥ 7♦, player 7♠, burned J♥ 4♠ 8♣, dealer Q♠. It lost the stake of 0.20. Bet 15 tied with A♦ against A♣ and won the war with K♣ against 8♠: it paid 0.30 on a stake of 0.20, the main bet back, 0.10 won and the raise back.
- Revealed server seed after the rotation: `28018d2f…c170`. Its SHA-256 is the hash shown before play. The next hash shown before play, `10e3a810…aff5`, became the active hash after the rotation.
- The server sends the player's and the dealer's card and, for each war, the burned cards and the war cards. All of them are the cards our code deals at those positions.

## The RTP of Every Bet

| Bet | Exact RTP | Stated |
|---|---|---|
| Main bet, always to war, per amount staked (raise counted) | 96.5551 % | 96.56 % |
| Tie side bet (10:1, 30:1, 60:1, 300:1 for one to four ties) | 95.3290 % | 95.32 % |
| Coloured Tie side bet (20:1, 125:1, 400:1, 1000:1 for one to four coloured ties) | 95.3409 % | 95.33 % |

Exact chances: a tie 7.4699 %, two ties in a row 0.5581 %, three 0.0417 %, four 0.0031 %. Burned cards are never shown and every order of the shoe is equally likely, so only the shown pairs change the chances. The chances in the payout tab agree with the exact ones to within 0.00008 percentage points (`04-rtp-payouts/enumeration.json`).

## Open

- What happens on a tie in a war, and how the side bets settle after a surrender.
