# Stake Baccarat

Status: audited. The commitment, the random numbers, the drawing rules, the exact RTP and the simulation are checked on one session of 21 bets.

## The Game

Two hands are dealt, the player and the banker. A hand counts the last digit of the sum of its cards: an ace is 1, two to nine count their number, ten and the pictures count 0. The hand closer to 9 wins. The bettor places chips on Player, on Banker, on Tie or on several of them. Whether a hand gets a third card follows fixed rules and is not a decision of the bettor. Player pays 1 to 1, Banker 0.95 to 1 and Tie 8 to 1. When the round is a tie, the stakes on Player and Banker are returned.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. Six floats are used.
3. `card = floor(float × 52)`, an index into Stake's card order: by rank from 2 to ace, and within a rank ♦ ♥ ♠ ♣. The cards come from an unlimited number of decks, so every draw can give any of the 52 cards, also one that is already on the table.
4. Cards 1 and 2 go to the player, cards 3 and 4 to the banker. With 8 or 9 on either hand nobody draws. Otherwise the player draws on 0 to 5. If the player stood, the banker draws on 0 to 5. If the player drew, the banker draws on 0 to 2, on 3 unless the player's third card is an 8, on 4 if it is 2 to 7, on 5 if it is 4 to 7 and on 6 if it is 6 or 7. The first third card is card 5, the second one card 6.

The first bet after a rotation has nonce 1. Code: [baccarat.mjs](../../provably-fair/baccarat.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Blackjack, Hilo & Baccarat". The documentation gives the cards and neither the drawing rules nor the payouts. The drawing rules are the standard rules of baccarat and are confirmed on Stake's calculation page and on every bet of the session.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 27 reference cases, the bet history, each of the 21 bets after its round and on its bet record, Stake's verifier with its calculation for the first and the last bet, four rounds on Stake's calculation page that show the third-card rules, the precision test | Passed: the cards and the totals of both hands of all 21 bets reproduce, with rank and suit, Stake's own calculation shows the same bytes, the same floats and the same cards as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window | Passed: three fields, and the table states that a tie pays 8 to 1. Three standard screenshots do not apply, because the game has no settings |
| 04-rtp-payouts | The payouts and the exact chance and RTP of the three fields over all six floats | Passed: RTP 98.9360 % on Banker, 98.7719 % on Player, 85.8830 % on Tie |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the card of each of the six draws against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 13 standard screenshots and 71 extras, all 2880×1620. Three standard screenshots do not apply |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/baccarat/02-rng/verify.mjs
node stake/audits/baccarat/04-rtp-payouts/rtp.mjs
node stake/audits/baccarat/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/baccarat/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgbaccarat20261121mxx1`, set before the first bet. Server seed hash before play: `ab2a0569…cfd1`.
- 21 bets with chips of 0.01 USDT, nonces 1 to 21: 4 on Player alone, 5 on Banker alone, 8 on Tie alone and 4 on two or three fields at once. The player won 14 rounds, the banker 6, and 1 round was a tie. The player took a third card in 11 rounds and the banker in 8. The first 15 bets followed the plan. Bets 16 to 21 were added on Tie to see a winning tie bet, which did not happen.
- Revealed server seed after the rotation: `5db4d9a0…392c`. Its SHA-256 is the hash shown before play. The next hash shown before play, `2a2221ad…e2db`, became the active hash after the rotation.
- Every bet reproduces: every card of both hands with rank and suit, both totals, the winner and the payout for all 21, on the game and on the bet record.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same six cards as our code.
- The account balance moved by the payout minus the stake after every bet. The balance is on every screenshot.

## Findings

1. **The RTP depends on the field.** Banker returns 98.9360 %, Player 98.7719 % and Tie 85.8830 %. A tie comes up in 9.54 % of the rounds and pays 9 times the stake, which leaves a house edge of 14.12 % on that field. Banker wins 45.84 % of the rounds and Player 44.61 %.
2. **Banker pays 0.95 to 1.** A winning chip of 0.01 on Banker paid 0.0195, on Player 0.02. The game does not state these two payouts on the table.
3. **A tie returns the stakes on Player and Banker.** Bet 6 had 0.01 on Banker, both hands ended on 7, and the bet paid back 0.01.
4. **The cards come from unlimited decks.** Every draw has all 52 cards, so the same card can appear twice in a round. In bet 13 the banker held the ♦K twice. The chances therefore differ slightly from a baccarat shoe of eight decks.
5. **The cards are almost perfectly even.** 2³² is not a multiple of 52, so 48 of the 52 cards are produced by 82,595,525 floats and the other 4 by 82,595,524.
6. **Stake computes Baccarat with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `baccarattest` and nonce 2708463, the four bytes make the first card the ♦3, and the player wins 7 to 6. The first three bytes alone would make it the ♣2, and the round would be a tie at 6. Stake's calculation page shows the ♦3.

## Notes

A bet record shows the loss in the payout field when less than the stake comes back: bet 12 had 0.03 on the three fields, got back 0.02 for the winning Player chip and is listed with −0.01.

## Open

- A winning Tie bet. The only tied round of the session had no chip on Tie, so the payout of 8 to 1 is taken from the text on the table.
