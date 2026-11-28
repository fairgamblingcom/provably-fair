# Gamdom Hilo

Status: audited. The formula reproduces the rounds of the three bets of this audit and 88 rounds read along without a bet, the chain leads back to the value Gamdom published, and the Hi and Lo multipliers the game shows follow from the deck.

## The Game

All players bet on the same round, which draws one card. Fixed bets: Red or Black 2×, Joker 99×, 2 to 9 1.5×, J Q K A 3×, K A 6×, A 12×. Hi and Lo bet that the card is higher or lower than the card of the round before, at multipliers that depend on that card. An equal card and a joker lose both. After a joker, Hi and Lo still refer to the last card that was not a joker. The lowest stake is 0.01.

## How a Result Is Computed

1. Every round has a hash. The hash of a round is the SHA-256 of the hash of the round after it.
2. `seed = SHA-256` of the JSON text `["<round hash>","<salt>"]`, with the salt `00000000000000000000edc5e1ed1ff95db154803c98356e3856e8eb8c74fd2d`
3. `index = (first 13 hex characters of seed, 52 bits) mod 800`
4. The deck is 33 times every card 2 to 9, J, Q, K, A in red and black, in that order, then 8 jokers: 792 + 8 = 800 cards. Card `index` is the card of the round.

Code: [hilo.mjs](../../provably-fair/hilo.mjs). Specification: [Gamdom's page and sample code](../../docs/provably-fair-2026-11-24.md), "How it works" and "Sample Code", section "Hilo".

## What Is on File

- Bet 1 of 2026-11-24, 14:59: 0.01 USDT on red in game 20,811,284, paid 0.02. The formula gives index 48, the red 2. The next round's announcement names the card before it as red 2.
- For games 20,811,285 to 20,811,287 the server sent the hash with the result and named the card in the next announcement: red 5, black Q, black 3. The formula gives the same cards, and each hash is the SHA-256 of the next.
- Gamdom's page says "The SHA256 of the final hash for Hilo starting at game 20,581,677 is 7d34cf09…91d7". The hash of game 20,811,284 reaches that value in 229,608 steps.

- Bet 2 of 2026-11-24, 16:08: 0.01 USDT on Hi in game 20,811,828, after a black 8. The formula gives the red 4; the bet was lost, and the server's payout message has 0 coins.
- 88 rounds read along on the WebSocket on 2026-11-24, 16:56 to 17:07, without a bet (`02-rng/watched-rounds.json`): for every round the formula gives the card the next announcement names, and every hash is the SHA-256 of the next. After the joker of round 20,811,811 the announcement kept the red 7 before it.
- Bet 3 of 2026-11-25, 13:42: 0.01 USDT on Lo at 1.09× in game 20,822,140, after an ace. The formula gives the black J; the bet won. The balance rose by 0.010900 USDT, 1.09 times the stake. The exact multiplier 0.99 / (726 / 800) = 1.0909× would have paid 0.010909; Gamdom's balance has six decimals, so the difference shows. The record shows x1.07. The hash of game 20,822,140 leads back to the hash of game 20,811,828 in 10,312 steps.
- In those 11 minutes the game showed the Hi and Lo multipliers for all 12 cards. Each is 0.99 divided by the chance on the 800 cards, shown with two decimals: after a 7, Hi pays 2.00× on the 8 to A and Lo 2.40× on the 2 to 6.

## Rerun

From the repository root, with Node 20 or newer and no packages to install. Each step is its own script:

```
node gamdom/audits/hilo/02-rng/verify.mjs
node gamdom/audits/hilo/04-rtp-payouts/rtp.mjs
```

- `02-rng/verify.mjs` reproduces every round on file from its hash and walks the chain back to the value Gamdom published. It exits with 1 on any failure.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `04-rtp-payouts/enumeration.json`.

`node gamdom/audits/hilo/run.mjs` runs both in order. The rounds of this audit are also in [seeds.csv](seeds.csv).

## Findings

1. **The deck has no 10.** It holds 2 to 9 and J, Q, K, A. The server numbers the twelve values 2 to 13, so it sends J as 10 and Q as 11. The game shows the letters.
2. **Hi and Lo pay the multiplier shown with two decimals, not the exact one.** Bet 3 paid 1.09× where the chance gives 1.0909×. Where the exact value has more than two decimals the bet returns less than 99 %: Hi after a 2 and Lo after an ace 98.92 %, Hi after a 4 or a 6 and Lo after a 9 or a Q 98.75 %. The other Hi and Lo bets return 99 %.
3. **The blog describes another game.** It says "Guess whether the next card will be higher, lower, or the same" and mentions "suit multipliers". Gamdom's Hilo has no bet on the same card and no suits, only red, black and a joker.

## Notes

- Gamdom presents its originals as zero edge: the game pays 99 %, and Gamdom states the remaining 1 % is returned through rakeback and bonuses. This audit measures against 99 %. Each fixed bet wins on a share of the 800 cards that makes 99.00 %: red 396 of 800 at 2×, joker 8 of 800 at 99×, A 66 of 800 at 12×. Hi and Lo pay 0.99 divided by their chance as well. The blog post on Zero Edge says "Now running at 100% RTP, Gamdom Hi-Lo".

## Open

- The progressive jackpot the server sends with every round (`jackpotCoins`).
