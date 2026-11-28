# Gamdom Blackjack

Status: audited. The commitment, the cards, the deal, the rules seen in play, the payouts and the simulation are checked on one session of 15 hands.

## The Game

Blackjack against the dealer on up to three seats, with the optional side bets Perfect Pair and 21+3. The table says "Blackjack pays 3 to 2" and "Insurance pays 2 to 1". The lowest stake is 0.01. This audit plays one seat without side bets.

## How a Result Is Computed

1. `hex = HMAC-SHA512(key = serverSeed, message = "clientSeed-nonce")`, 128 hex characters
2. 32 cards of 4 hex characters (16 bits) each: `index = floor(value / 65536 × 52)`, rank `index mod 13` (2 to A), suit `floor(index / 13)` (hearts, diamonds, clubs, spades). Every card is drawn on its own, so the deck is unlimited.
3. Card 1 goes to the player, card 2 is the dealer's open card, card 3 goes to the player, card 4 is the dealer's hidden card. Then the cards go out in the order of play: after a split both hands get their second card at once, every hit and double takes the next card, and the dealer draws last.
4. The dealer draws to 17 and stands on soft 17. A win pays 2 times the stake, a push returns it, in Gamdom's coins.

The first hand after a rotation has nonce 1. Code: [blackjack.mjs](../../provably-fair/blackjack.mjs). Specification: [Gamdom's sample code](../../docs/provably-fair-2026-11-24.md), "Sample Code", section "Blackjack". Steps 1 and 2 are in that code. Steps 3 and 4 follow from the hands of the session and reproduce all 15.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first hand, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the table at the end of hands 1 and 15, the bet record of each of the 15 hands, Gamdom's verifier for the first and the last hand and for a third input | Passed: the cards of all 15 hands reproduce in the order they were dealt, and Gamdom's verifier shows the same 32 cards. Two standard screenshots do not apply, because the verifier shows no calculation steps |
| 03-game-logic | The game as it opens in a private window | The three standard screenshots of settings do not apply: Blackjack has no setting that changes its payouts. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | The rules seen in play, the RTP of the best play under every combination of the open rules | Passed: 99.33 % to 99.43 % with the rules seen |
| 05-simulation | 10,000,000 simulated cards | Passed: one chi-squared test of the 52 cards against the exact 16-bit counts, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-24 |

## Rerun

From the repository root, with Node 20 or newer and no packages to install. Each step is its own script:

```
node gamdom/audits/blackjack/02-rng/verify.mjs
node gamdom/audits/blackjack/04-rtp-payouts/rtp.mjs
node gamdom/audits/blackjack/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the seed commitment and reproduces every bet of the session. It exits with 1 on any failure.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes the files in `04-rtp-payouts/`.
- `05-simulation/simulate.mjs` simulates cards with real HMAC results and fresh random server seeds and writes `05-simulation/simulation.json` and the charts, 10,000,000 cards by default. With a number given as an argument it only prints the result.

`node gamdom/audits/blackjack/run.mjs` runs all three in order. The seed pair of this audit is also in [seeds.csv](seeds.csv).

## The Session of 2026-11-24

- Client seed `fgblackjack20261124qswb`, set before the first hand. Server seed hash before play: `d7e6a090…56a0`.
- 15 hands of 0.01 USDT on one seat, nonces 1 to 15, played by a fixed plan: split a pair, double a hard 10 or 11, hit below 17. Four splits (4s, kings, 8s, aces), one double after a split, two offers of insurance, both declined.
- Revealed server seed after the rotation: `434d57d5…55f0`. Its SHA-256 is the hash shown before play. The next hash shown before play, `c9c55b11…8b76`, became the active hash after the rotation.
- Every hand reproduces card by card: the player's hands, the dealer's hand with its hidden card, the payout in coins, and the wallet when the next hand starts.
- Gamdom's verifier shows the same 32 cards as our code for the first hand, the last hand and a third input. The third input is the revealed server seed of the session with client seed `fairgambling` and nonce 1 (`02-rng/06-precision-test.png`).

## Findings

1. **The deck is unlimited, not a single deck.** The description says the game is "familiar territory for anyone who's played single-deck Blackjack". Every card is drawn on its own from 52, so the same card can come twice in one round: hand 2 dealt the ace of diamonds twice, hand 9 the eight of spades twice.
2. **Split aces get one card each.** In hand 14 the player split two aces, got 6 and an ace, and the round went to the dealer. The second ace could not be split again or played. The description does not say this. It lowers the RTP by about 0.2 %.
3. **The dealer plays out the hand also when the player is bust.** In hands 7, 11 and 13 the player went over 21 and the dealer still drew to 17.
4. **The cards come from 16-bit numbers.** 65,536 values do not split evenly over 52 cards: 16 cards come from 1,261 values, 36 from 1,260. Stake and Shuffle use 32 bits.

## Notes

- Gamdom presents its originals as zero edge: the game pays 99 %, and Gamdom states the remaining 1 % is returned through rakeback and bonuses. This audit measures against 99 %. With the rules the hands showed, the best play returns 99.43 % if the dealer checks for blackjack before the player acts, 99.33 % if not, so it is at or above the 99 % it is measured against. The description says "Blackjack runs at a flat 100% RTP, so there's no built-in house margin on the base game"; even the most favourable combination of the open rules returns 99.63 %.

## Open

- Whether the dealer checks for blackjack before the player acts. No dealer blackjack came up in the session.
- Whether two different ten-value cards can be split.
- A natural blackjack at a low stake: 3 to 2 on 15 coins is 37.5 coins, and the cut to whole coins of the other games would pay 37.
- The side bets Perfect Pair and 21+3, whose payouts the description lists in part.
