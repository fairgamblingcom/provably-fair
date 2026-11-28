# Stake Video Poker

Status: audited. The commitment, the random numbers, the shuffle, the order of the replacement cards, the payouts and the simulation are checked on one session of 20 bets. The RTP is computed for the best holds. Six lines of the pay table were not dealt in the session and are listed under Open.

## The Game

The player gets five cards from one deck of 52, holds any of them and draws new cards for the rest, once. The final hand pays by a table of nine poker hands, from 1× for a pair of jacks or better to 800× for a royal flush. Every other hand loses the stake. The game has no settings. Like Blackjack, the result depends on the player's decisions.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per card.
3. `pick = floor(float × cards left)`. The first float picks one of the 52 cards in Stake's card order: by rank from 2 to ace, and within a rank ♦ ♥ ♠ ♣. The card leaves the deck, the second float picks one of the 51 cards left, and so on.
4. Cards 1 to 5 are the first hand, from left to right.
5. Every card that is not held is replaced, from left to right, by the next card of the deck, starting with card 6.
6. The final hand pays the bet amount times the multiplier of its line in the pay table.

A bet uses at most ten cards. The first bet after a rotation has nonce 1. Code: [video-poker.mjs](../../provably-fair/video-poker.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Video Poker". The documentation gives the shuffle. It does not say which cards make the first hand, in which order the replacement cards come, or what the hands pay. These are read from the game and from the session.

## The Pay Table

| Hand | Multiplier | Chance with the best holds | Share of the RTP |
|---|---|---|---|
| Royal flush | 800× | 0.0025 % (1 in 40,349) | 1.98 % |
| Straight flush | 60× | 0.0110 % | 0.66 % |
| 4 of a kind | 22× | 0.2363 % | 5.20 % |
| Full house | 9× | 1.1512 % | 10.36 % |
| Flush | 6× | 1.1022 % | 6.61 % |
| Straight | 4× | 1.1220 % | 4.49 % |
| 3 of a kind | 3× | 7.4449 % | 22.33 % |
| 2 pair | 2× | 12.9280 % | 25.86 % |
| Pair of jacks or better | 1× | 21.4528 % | 21.45 % |
| Nothing | 0× | 54.5493 % | 0 % |

The multipliers are read from the game. The chances are counted over all first hands and all draws.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 22 reference cases, the bet history, the first hand with the cards held and the final hand of every bet, the bet record of each of the 20 bets, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: all ten cards of every bet reproduce with rank and suit, the final hand of all 20 bets follows from the cards held, Stake's own calculation shows the same bytes, the same floats and the same cards as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window, the pay table at a bet amount of 0.1, the description with the stated RTP | Passed: the nine lines of the pay table in the code are the nine lines of the game. Three standard screenshots do not apply, because the game has no settings |
| 04-rtp-payouts | The pay table with the evidence for each line and the RTP with the best holds | Computed: 98.9445 % with the best holds |
| 05-simulation | 10,000,000 simulated bets | Passed: one chi-squared test of the pick of each of the first ten cards against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 13 standard screenshots and 88 extras, all 2880×1620. Three standard screenshots do not apply |
| 09-history | Log of this audit | Started 2026-11-22 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/video-poker/02-rng/verify.mjs
node stake/audits/video-poker/04-rtp-payouts/rtp.mjs
node stake/audits/video-poker/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/video-poker/run.mjs` runs them in order.

## The Session of 2026-11-22

- Client seed `fgvideopoker20261122g1fc`, set before the first bet. Server seed hash before play: `4e0fec07…f06d`.
- 20 bets of 0.01 USDT, nonces 1 to 20. The number of cards held was 0 once, 1 seven times, 2 seven times, 3 three times, 4 once and 5 once: 39 cards held and 61 drawn. The final hands were three times 3 of a kind, one 2 pair, four times a pair of jacks or better and twelve hands that paid nothing.
- Revealed server seed after the rotation: `77e0de2c…703e`. Its SHA-256 is the hash shown before play. The next hash shown before play, `b55907ec…e663`, became the active hash after the rotation.
- Every bet reproduces. Our code deals the same first hand as the bet record shows, and with the cards held in the session it arrives at the same final hand, card by card with rank and suit, the same multiplier and the same payout for all 20.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same ten cards as our code.
- The account balance moved by the payout minus the stake after every bet.

## Findings

1. **The deck is fixed by the seed, and the hold only decides which positions get the next cards.** A position that is not held does not have a replacement card of its own. The replacements are taken from the deck in order and filled in from left to right. In bet 1 the second and the fifth card were held: the first, third and fourth position got cards 6, 7 and 8 of the deck. Stake's calculation page lists these cards as "Coming Cards". All 20 final hands follow this rule. A rule with a fixed replacement card for every position would reproduce only 6 of them.
2. **The return depends on how the hand is played.** A simple rule (keep a straight or a flush, else every card of a pair or more, else four cards of one suit, else jacks and higher) returned 96.42 % in the simulation. Drawing five new cards every time returned 33.62 %.
3. **The highest payout is 800× for a royal flush.** With the best holds it comes once in 40,349 bets. The top two lines together make up 2.64 % of the RTP.
4. **Stake computes Video Poker with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `videopokertest` and nonce 3484672, the four bytes make the first card the ♦3. The first three bytes alone would make it the ♣2. Stake's calculation page shows the ♦3.

## Notes

- A bet record shows the loss in the payout field when the hand pays nothing: a lost bet of 0.01 is listed with −0.01.
- In bet 8 all five cards were held. No card was drawn and the final hand is the first hand.
- Bets 7 to 10 were held differently from the simple rule on purpose, to cover every number of held cards from none to five.

## Open

- The six lines above 3 of a kind: straight, flush, full house, 4 of a kind, straight flush and royal flush. Their multipliers are stated in the pay table and none of them was dealt in the session.
- Whether the ace counts low in a straight (ace to five). The RTP is computed with the usual rule that it does.
