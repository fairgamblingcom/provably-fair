# Duel Blackjack

Status: audited. The commitment, the cards, the payouts, the rakeback, the house edge of the rules and the simulation are checked on two sessions with 65 hands, one of them split and 15 with both side bets.

## The Game

Blackjack against the dealer with an infinite deck. The rules window says: the dealer stands on 17, a natural ends the game at once, the player may double on any first two cards and split once, split aces cannot be hit, blackjack against blackjack is a push. Insurance is offered when the dealer shows an ace. Two side bets, Perfect Pairs and 21 + 3, can be added. The lowest stake is 0.01.

## How a Result Is Computed

1. Every card is its own draw from a full deck of 52: `digest = HMAC-SHA256(key = serverSeed read as hex bytes, message = "clientSeed:nonce:cursor")`. The digest is read in steps of 8 hex characters (32 bits); the first value below 52 × ⌊2³² / 52⌋ is taken modulo 52 and picks the card from the list 2D, 2H, 2S, 2C, 3D, … AC.
2. Cursor 0 is the player's first card, 1 the dealer's up card, 2 the player's second card, 3 the dealer's hole card. The player's further cards follow in the order of the actions, then the dealer's.
3. The dealer draws to 17 and stands on every 17. The dealer does not draw when the player has busted or has a natural.
4. A win returns 2 times the stake, a blackjack 2.5 times, a push the stake, not rounded. A double takes a second stake.
5. A split is offered only on two cards of the same rank (not on 10 and K). After the split the hand Duel calls the main hand, shown on the right, gets the next card, then the second hand on the left gets one, and the main hand is played first. A double is offered on both.
6. The side bets look at the player's first two cards and the dealer's up card, with their suits, and pay their multiplier as the total return. They are paid at the end of the hand.

One hand uses one nonce. The first hand after a rotation has nonce 0. Code: [blackjack.mjs](../../provably-fair/blackjack.mjs) and [cards.mjs](../../provably-fair/cards.mjs). Specification: [Duel's verifier code](../../docs/provably-fair-2026-11-24.md), section "Blackjack", for step 1. Steps 2 to 4 are read from the hands and the balance.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the SHA-256 of the revealed seed's bytes is the hash shown before the first hand, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 69 reference cases, the bet history, the table after hands 1 and 15, the record and the Verify tab of each of the 15 hands, Duel's verifier for the first and the last hand and a third input | Passed: every card of every hand reproduces, the 20 next cards on each record too, and Duel's verifier lists the same 50 cards for each of the three nonces. Two standard screenshots do not apply, because the verifier shows the result and its code on one screen |
| 03-game-logic | The rules and the side bet payouts as the game shows them, and the game as it opens in a private window | Passed: the hands follow the rules shown. The three setting screenshots do not apply |
| 04-rtp-payouts | Payout rule, measured balances and rakeback, exact house edge of the rules and RTP of the side bets | Passed: 0.5704 % house edge with the best play, returned as 0.57 % rakeback |
| 05-simulation | 1,000,000 simulated cards | Passed: one chi-squared test of the 52 cards against equal chances, result in `simulation.json` |
| 06-production | One hand record with a gain and one with a loss | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620. Five do not apply |
| 09-history | Log of this audit | Started 2026-11-24 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of this repository:

- `node duel/audits/blackjack/02-rng/verify.mjs` checks every reference case: the commitment, each result and each payout
- `node duel/audits/blackjack/04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` in `04-rtp-payouts`
- `node duel/audits/blackjack/05-simulation/simulate.mjs [cards]` (default 1,000,000 cards) runs the simulation and writes `05-simulation/simulation.json`. With an argument it only prints the result

`node duel/audits/blackjack/run.mjs` runs all three in order and fails if one fails.

## The Session of 2026-11-24

- Client seed `fgblackjack202611243e4a`, set before the first hand. Server seed hash before play: `b3cc21cd…3d8a`.
- 15 hands of 0.01 USD, nonces 0 to 14, played by basic strategy: two naturals, one double, insurance declined once, three other wins, ten losses.
- Revealed server seed after the rotation: `dce6dbfe…0008`. The SHA-256 of its bytes is the hash shown before play.
- Every card reproduces in the order above, and so do the 20 next cards each record lists.
- Six balances were read: wins returned exactly 2 times the stake of 0.0100135182 USDT, the two naturals exactly 2.5 times, and the double took exactly one more stake.
- The Zero Edge rakeback pool grew by 0.000856156 USDT, exactly 0.57 % of the 15 base stakes. The extra stake of the double added nothing.
- Duel's verifier shows the same 50 cards as our code for nonces 0, 8 and 14.

## The Second Session of 2026-11-25

- Client seed `fgblackjack20261125udu4`. Server seed hash before play: `73777045…9367`. Revealed after the rotation: `ef461639…edc7`.
- 50 hands of 0.01 USD, nonces 0 to 49 (hands 16 to 65 of this audit). Hands 16 to 50 were played to reach a pair; hand 50 split two 7s against a dealer 9 and doubled both hands. Hands 51 to 65 had 0.01 on Perfect Pairs and 0.01 on 21 + 3.
- Every card reproduces, the split hand and the 20 next cards on each record too.
- Four side bets won: a Straight (12×) in hand 56, a Colored Pair (11×) in hand 59 and a Flush (5×) in hands 61 and 62. The game named each one on the record, and the balance rose by the multiplier times the stake.
- The rakeback pool grew from 0.002989189759159902 to 0.005842785289528152 USDT, exactly 0.57 % of the 50 base stakes. The doubles, the split stake and the side bets added nothing.

## Findings

1. **The rules carry a house edge of 0.5704 %, and Duel returns 0.57 % of every base stake.** We computed the exact expected value of the rules with the best play for an infinite deck: −0.5704 % when a double after a split is allowed, −0.6902 % when it is not. Duel's economics changelog names 0.57 % as the edge at the largest base bet, and the rakeback pool grew by exactly 0.57 % of the base stakes. For a player who plays perfectly, the net edge is 0.0004 %.
2. **Zero Edge holds only for perfect play.** The rakeback is a fixed share of the base stake. A player who deviates from the best play loses more than 0.57 % and gets the same 0.57 % back. Duel says this itself: its leaderboard rules count "blackjack mistakes" by the EV lost.
3. **The double after a split is allowed, so the 0.5704 % applies.** In hand 50 the game offered Double on both hands after the split.
4. **The rakeback config reads 82.456 %.** That is 47/57: 0.47 of the 0.57 points, and the Zero Edge rakeback of 0.1 % that every original gets adds the rest.
5. **Both side bets return 100 % if the multipliers are total returns.** Perfect Pairs: 27 × 1/52 + 11 × 1/52 + 7 × 2/52 = 1. 21 + 3 returns exactly 100 % when Suited Trips pays 6304/52 = 121.2308×, which the game shows as "~121x". Played in 15 hands: the four wins paid exactly the table. The payout of the Colored Pair is 0.0000000022 USDT below 13 stakes; every other payout of the session matches to ten decimals.
6. **A split needs two cards of the same rank.** The game did not offer a split on 10 and K. With the best play two ten-value cards are never split, so the house edge does not change.
7. **The side bets pay no rakeback.** The rakeback pool grew only by 0.57 % of the base stakes. Both side bets return 100 % before any rakeback.
8. **The cards are drawn without bias.** Each card is its own HMAC with rejection sampling, the same draw as in Hilo.

