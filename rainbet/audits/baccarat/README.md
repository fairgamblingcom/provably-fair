# Rainbet Baccarat

Status: audited. The commitment, every card, every payout, the exact RTP of all nine bets and the simulation are checked on one session of 15 bets.

## The Game

Punto Banco from an 8-deck shoe. The player bets on Player, Banker or Tie, and can add side bets: Player Pair, Banker Pair, Either Pair, Perfect Pair, Player Bonus and Banker Bonus. Player pays 1:1, Banker 0.95:1 and Tie 8:1; on a tie, Player and Banker bets are returned. The rules state the RTP of every bet except Perfect Pair, a maximum payout of 190,000, bets from 0.10 to 50,000, Tie up to 10,000 and side bets up to 3,000.

## How a Result Is Computed

1. A stream of 32-bit numbers: `HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:baccarat:step")`.
2. Every round starts from a fresh 8-deck shoe of 416 cards. Each card is drawn without replacement: an unbiased number j below the number of cards left picks the card, which is swapped to the end of the remaining shoe (a lazy Fisher-Yates shuffle).
3. The cards are dealt player, banker, player, banker. Unless either hand has a natural (8 or 9), the player draws a third card on 0 to 5, and the banker draws by the standard Punto Banco table. Totals are the sum of the card values modulo 10: aces count 1, tens and faces 0.

The first bet on a seed pair has nonce 0. Code: [baccarat.mjs](../../provably-fair/baccarat.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "Baccarat", Current Logic. The payouts are not in that code; they are read from the rules of the game, see `04-rtp-payouts/pay-table.json`.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | Reference cases, the bet history, each of the 15 bets after its deal, the bet records of bets 6 to 15, Rainbet's verifier for the first and the last bet, for seed 123 and for a second test input | Passed: all 15 deals are the cards our code computes, in the same order, with the same third cards, totals and winner, and Rainbet's verifier shows the same cards, totals and winner for all four inputs (it lists the player's third card first) |
| 03-game-logic | The rules with the RTP of every bet, the payout tab, the side bets, the game in a private window and three bet settings | Passed: every payout of the session, main and side bets, is the stake times the multiplier of the pay table |
| 04-rtp-payouts | The pay table and the exact RTP of all nine bets | Passed: all eight stated RTPs match the exact values to two decimals |
| 05-simulation | 1,000,000 simulated rounds | Passed: one chi-squared test of the winner against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 40 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node.js and no packages:

```
node rainbet/audits/baccarat/02-rng/verify.mjs
node rainbet/audits/baccarat/04-rtp-payouts/rtp.mjs
node rainbet/audits/baccarat/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `rtp-by-bet.csv` and `enumeration.json`. `05-simulation/simulate.mjs` simulates 1,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/baccarat/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fgbaccarat20261127y34g`, set by the rotation that ended the Moles session. Server seed hash before play: `87e7371d…43fc`.
- 15 rounds, nonces 0 to 14: Player, Banker and Tie on their own, and every side bet together with a main bet, all with chips of 0.10.
- Revealed server seed after the rotation: `b5b7b722…04df`. Its SHA-256 is the hash shown before play. The next hash shown before play, `75d0da99…c2be`, became the active hash after the rotation.
- The server sends every card, the totals, the winner and the payout of each wager. All 15 deals are the ones our code computes. Wins paid 2x on Player, 1.95x on Banker, 12x on a Player Pair (5♠ 5♣) and 6x on Either Pair (banker 9♣ 9♦); Player and Banker were returned on the two ties.

## The RTP of Every Bet

| Bet | Pays | Exact RTP | Stated |
|---|---|---|---|
| Player | 1:1, tie returned | 98.7649 % | 98.76 % |
| Banker | 0.95:1, tie returned | 98.9421 % | 98.94 % |
| Tie | 8:1 | 85.6404 % | 85.64 % |
| Player Pair | 11:1 | 89.6386 % | 89.64 % |
| Banker Pair | 11:1 | 89.6386 % | 89.64 % |
| Either Pair | 5:1 | 86.2901 % | 86.29 % |
| Perfect Pair | 25:1 | 86.9706 % (see note) | not stated |
| Player Bonus | 1:1 to 30:1 | 97.3483 % | 97.35 % |
| Banker Bonus | 1:1 to 30:1 | 90.6269 % | 90.63 % |

Exact chances of a round: Player 44.6247 %, Banker 45.8597 %, Tie 9.5156 %. Every figure comes from all sequences of cards the code can deal, with their exact chances (`04-rtp-payouts/enumeration.json`).

