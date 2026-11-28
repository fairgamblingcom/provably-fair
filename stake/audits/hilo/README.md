# Stake Hilo

Status: audited. The commitment, the random numbers, the multiplier rule, the exact RTP and the simulation are checked on one session of 16 bets.

## The Game

A card lies open, and the player guesses how the next card compares to it. The king is the highest card and the ace the lowest. On most cards the two guesses are "higher or same" and "lower or same". On an ace they are "higher" and "same", on a king "same" and "lower". A right guess raises the multiplier, a wrong guess loses the bet. The player can also skip a card, which draws the next card without a guess, and can cash out after every right guess. The first card, the start card, is set by the player before the bet.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per card drawn.
3. `card = floor(float × 52)`, an index into Stake's card order: by rank from 2 to ace, and within a rank ♦ ♥ ♠ ♣. The cards come from an unlimited number of decks. The first float is the card after the first guess or skip, the second float the card after the second, and so on.
4. A guess wins when the rank of the new card is one of its winning ranks. The multiplier starts at 0.99, and every guess won multiplies it by 13 divided by the number of winning ranks. A skip does not change it.

The first bet after a rotation has nonce 1. Code: [hilo.mjs](../../provably-fair/hilo.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Blackjack, Hilo & Baccarat". The documentation gives the cards and not the multipliers. The rule in step 4 is taken from the game.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, each of the 16 bets after its game and on its bet record, the total after every step, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: every card of all 16 bets reproduces with rank and suit, Stake's own calculation shows the same bytes, the same floats and the same cards as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window and the two guesses with their chance and multiplier on a king, on an ace and on a 5 | Passed: each guess pays 0.99 × 13 / winning ranks, from 1.07× to 12.87× |
| 04-rtp-payouts | The multiplier rule and the exact chance and RTP of all 26 guesses | Passed: RTP 99.000000 % |
| 05-simulation | 10,000,000 simulated games | Passed: one chi-squared test of the card of each of the first eight draws against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 81 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/hilo/02-rng/verify.mjs
node stake/audits/hilo/04-rtp-payouts/rtp.mjs
node stake/audits/hilo/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/hilo/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fghilo20261121jprc`, set before the first bet. Server seed hash before play: `46886d55…5324`.
- 16 bets of 0.01 USDT, nonces 1 to 16, with 29 guesses and 3 skips. 12 bets were cashed out and 4 ended on a wrong guess. The highest payout was 6.435× for one guess of "higher or same" on a queen, the longest game won four guesses in a row.
- Revealed server seed after the rotation: `382d7179…6948`. Its SHA-256 is the hash shown before play. The next hash shown before play, `a491f8f6…e1e9`, became the active hash after the rotation.
- Every bet reproduces. A bet record shows the start card, every card drawn and the guess that led to it: all 32 cards drawn in the 16 bets are the cards our code computes from the seed, in the same order, with rank and suit.
- The total multiplier and the total profit after every step are on screenshots. Every total is 0.99 times the product of 13 divided by the winning ranks of the guesses won.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same cards as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The RTP is 99 %, however many guesses are made.** The factor 0.99 is taken once per bet. Every guess then pays 13 divided by its winning ranks, which is exactly fair. In bet 8 four guesses with chances of 12, 12, 8 and 7 in 13 paid 3.50637277×, which is 0.99 × 13/12 × 13/12 × 13/8 × 13/7.
2. **The start card does not come from the seed;** the game proposes the last card of the previous game, Skip Card changes it, and the RTP is the same for every start card.
3. **A skip draws a card and changes nothing else.** After a skip the multiplier is the same as before. If the skip comes before the first guess, the game shows a total of 0.99× and does not allow a cash-out until a guess has been won.
4. **The cards come from unlimited decks.** Every draw has all 52 cards. In bet 5 the start card and the next card were both the ♣Q.
5. **Stake pays the exact multiplier.** Bet 3 paid 0.02614219 on 0.01 for 2.61421875×, which the game displays as 2.61×.
6. **Stake computes Hilo with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `hilotest` and nonce 224184, the four bytes make the first card the ♦5. The first three bytes alone would make it the ♣4. Stake's calculation page shows the ♦5.

## Notes

The game and the bet record round a multiplier differently in one case: 6.435× is shown as 6.43× in the game and as 6.44× on the bet record. The payout was 0.06435.

## Open

- Long games. The longest game of the session drew five cards. A game can draw up to 52, and what happens at that limit was not seen.
