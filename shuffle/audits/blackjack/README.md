# Shuffle Blackjack

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 17 hands. Two rules that change the RTP could not be observed.

## The Game

Blackjack against the dealer with an unlimited deck. A blackjack pays 3 to 2, a win 1 to 1, a push returns the stake. The dealer draws below 17 and stands on every 17. The player can hit, stand, double on any two cards and split once. Insurance is offered when the dealer's open card is an ace and pays 2 to 1. Two side bets can be placed on the tab "Side bet": Perfect Pairs and 21 + 3.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, one round of 32 bytes for every eight cards
2. One float per card, each from four bytes: `float = b0/256 + b1/256² + b2/256³ + b3/256⁴`
3. `card = floor(float × 52)`: the four twos, the four threes, up to the four aces. Cards 0 and 1 of a rank are red, 2 and 3 black.
4. The deal is player, dealer, player, dealer: cards 1 and 3 go to the player, card 2 is the dealer's open card and card 4 the hidden one. Every further card is taken as it is needed: after a split one card for each hand, then the hits of the first hand, then of the second, then the dealer's draws.

The first hand after a rotation has nonce 1. Code: [blackjack.mjs](../../provably-fair/blackjack.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Blackjack". The documentation gives steps 1 to 3. The order of step 4, the rules of play and the payouts of the side bets are taken from Shuffle's client code, the class `Blackjack` in the scripts of the game page, read on 2026-11-23, and the session confirms them.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first hand, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 20 reference cases, the bet history, the table after every hand, the bet record of each of the 17 hands, Shuffle's verifier for the first and the last hand, for seed 123 and for the precision test | Passed: all 17 hands reproduce, card for card, with the dealer's draws. Shuffle's verifier shows the same cards, and the precision test shows that all four bytes are used. Two standard screenshots do not apply, because Shuffle's verifier shows no calculation steps |
| 03-game-logic | The main bet at 0.1, the side bets at 0.1, and the description under the game | Passed: every hand paid what the rules give. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | The rules, the exact RTP of the main bet with the best decisions for the rules of the client code and for the open variants, and of both side bets | Computed |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the cards at eight places against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 14 standard screenshots and 58 extras, all 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-23 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/blackjack/02-rng/verify.mjs
node shuffle/audits/blackjack/04-rtp-payouts/rtp.mjs
node shuffle/audits/blackjack/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/blackjack/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-23

- Client seed `fgblackjack202611238hiy`, set before the first hand. Server seed hash before play: `27324d0c…ccb4`.
- 17 hands, nonces 1 to 17: 15 with 0.01 USDT on the main bet, and 2 with 0.005 on the main bet and 0.005 on each side bet. Three blackjacks paid 2.5 times the stake, 5 hands won (one of them the second hand of a split), 2 pushed (one of them the first hand of the split), 8 lost. Three hands were doubled, one was split, insurance was offered once and declined. Both side bets lost in both hands they were placed.
- Revealed server seed after the rotation: `bee2bd47…f4f7`. Its SHA-256 is the hash shown before play. The next hash shown before play, `8f1f5d6c…9dc7`, became the active hash after the rotation.
- Every hand reproduces: the cards of the player's hands and of the dealer, the outcome, the result of both side bets and the payout.
- Shuffle's verifier shows the same 52 cards as our code for the first hand, the last hand, seed 123 and the precision test.
- The balance moved by the payout minus the stake after every hand.

## Notes

- A split is allowed on two cards of the same rank and on any two ten-value cards, for example a ten and a king.
- After a split a hand of two cards with 21 is no blackjack and pays 1 to 1.
- The side bets are judged on the player's first two cards and the dealer's open card. After a split these are the first cards of the two hands.
- When the player goes bust, the bet record still shows the dealer's hidden card.
- Three bets of Crash, Slide and Stonks were placed between hand 15 and hand 16. They do not use the seed pair, and the nonce went on from 15 to 16. The bet history therefore shows them between the hands.
- Shuffle's verifier shows 52 cards in the order of the floats for a game, a client seed, a server seed and a nonce. It does not deal them and shows neither the bytes nor the floats, so the two standard screenshots of the calculation steps do not apply. The cards in the server's answer at the end of every hand take their place.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.

## Open

- Whether the dealer checks for blackjack with a ten-value card open, and with an ace open after insurance. No dealer blackjack came up in the session.
- Whether split aces get one card each, and whether a hand can be doubled after a split. The split of the session was of two nines and was not doubled.
- A winning side bet and a taken insurance.
