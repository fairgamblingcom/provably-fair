# Stake Blackjack

Status: audited. The commitment, the random numbers, the dealing order, the payouts and the simulation are checked on one session of 42 hands. The RTP is computed for the best decisions. Three rules could not be observed in the session and are listed under Open.

## The Game

The player and the dealer get two cards each, one of the dealer's cards face down. The player draws cards to get closer to 21 than the dealer without going over. The decisions are hit, stand, double (double the stake for exactly one more card) and split (play a pair as two hands with a second stake). When the dealer's open card is an ace, the player can take insurance for half the bet. A win pays 1 to 1, a blackjack 3 to 2, and insurance 2 to 1. Unlike the other Originals, the result depends on the player's decisions.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per card.
3. `card = floor(float × 52)`, an index into Stake's card order: by rank from 2 to ace, and within a rank ♦ ♥ ♠ ♣. The cards come from an unlimited number of decks.
4. Cards 1 and 2 go to the player. Card 3 is the dealer's open card, card 4 the dealer's hidden card. Every further card is used in the order it is needed: after a split one card for each of the two hands, then the player's hits hand by hand, then the dealer's draws.
5. The dealer draws on 16 or less and stands on 17 or more.

The first bet after a rotation has nonce 1. Code: [blackjack.mjs](../../provably-fair/blackjack.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Blackjack, Hilo & Baccarat". The documentation gives the cards and not the order in which they are used or the rules of the table. Both are read from the session.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 44 reference cases, the bet history, the table before every decision and after every hand, the bet record of each of the 42 hands, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: every card of all 42 hands reproduces with rank and suit, in the order the decisions used them, Stake's own calculation shows the same bytes, the same floats and the same cards as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window | Passed: the table states that blackjack pays 3 to 2 and insurance 2 to 1. Three standard screenshots do not apply, because the game has no settings |
| 04-rtp-payouts | The rules with the evidence for each and the RTP with the best decisions | Passed: 99.4296 % when the dealer stands on a soft 17, which is the 99.43 % Stake states. It would be 99.2108 % if the dealer hit a soft 17 |
| 05-simulation | 10,000,000 simulated hands | Passed: one chi-squared test of the card of each of the first eight draws against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 13 standard screenshots and 201 extras, all 2880×1620. Three standard screenshots do not apply |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/blackjack/02-rng/verify.mjs
node stake/audits/blackjack/04-rtp-payouts/rtp.mjs
node stake/audits/blackjack/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/blackjack/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgblackjack20261121jbr2`, set before the first bet. Server seed hash before play: `b88ee4c2…ef36`.
- 42 hands of 0.01 USDT, nonces 1 to 42, played around midnight. The decisions were 40 hits, 25 stands, 1 double and 2 splits. Insurance was offered five times, taken twice and declined three times. Of the 44 hands of the player 17 won, 22 lost and 5 were pushes. The dealer had one blackjack. The first 17 hands followed the plan. Hands 18 to 42 were added until a pair had been split.
- Revealed server seed after the rotation: `d40180b7…5c47`. Its SHA-256 is the hash shown before play. The next hash shown before play, `3c8c9c35…3b4a`, became the active hash after the rotation.
- Every hand reproduces. Played with the same decisions, our code deals the same cards to the same hands as the bet record shows, for the player and for the dealer, with rank and suit, and arrives at the same result, the same stake and the same payout for all 42.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same cards as our code.
- The account balance moved by the payout minus the stake after every hand.

## Findings

1. **The cards are fixed by the seed, and the decisions only choose who gets them.** The fourth card is the dealer's hidden card whatever the player does. A card the player does not take goes to the next hand or to the dealer. In hand 42 a pair of twos was split: the fifth and sixth card went to the two hands, the next three to the first hand, and the dealer drew after that.
2. **The RTP with the best decisions is the RTP Stake states.** Stake gives 99.43 % for the game. Computed for unlimited decks with the rules of this table, the best decisions return 99.4296 %. This holds if the dealer stands on a soft 17, which the session did not show. If the dealer hit a soft 17, the result would be 99.2108 %. The match is the reason the audit assumes the first.
3. **The return depends on how the hand is played.** Hitting below 17 and never doubling or splitting returns 94.33 %, and returned 94.36 % in the simulation. The stated 99.43 % needs the best decision in every situation.
4. **Insurance returns less than the main bet.** It costs half the bet and pays 2 to 1 when the dealer's hidden card has the value ten, which happens 4 times in 13. That is a return of 92.31 % on the insurance stake.
5. **The cards come from unlimited decks.** In hand 3 the player was dealt the ♦A twice, split the pair and got a third ace on the first hand.
6. **When the player goes bust, the bet record does not show the dealer's hidden card;** it is card 4 and can be computed from the seed.
7. **Stake computes Blackjack with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `blackjacktest` and nonce 1725224, the four bytes make the player's first card the ♦5. The first three bytes alone would make it the ♣4. Stake's calculation page shows the ♦5.

## Notes

- The stake on a bet record includes doubles, splits and insurance: a hand with insurance is listed with 0.015, a doubled hand with 0.02.
- There is no screenshot of the table after hand 3. Split aces allow no further decision, so the hand was complete right after the split. Its cards and its result are taken from the bet record.
- The bet list on the game page holds 40 rows. The two oldest hands of the session are on a screenshot of the account's full bet list.

## Open

- A player blackjack and a winning insurance bet. Both payouts are stated on the table and were not dealt in the session.
- What the dealer does on a soft 17. No dealer hand of the session stood at a soft 17. The audit assumes that the dealer stands (finding 2).
- Whether the dealer checks for blackjack with a ten-value card open, and whether a hand can be split a second time. Neither situation came up. The RTP is computed with a check on ten-value cards and with one split.
