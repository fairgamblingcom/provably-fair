# Duel Video Poker

Status: audited. The commitment, the cards, the payouts, the rakeback, the exact RTP with the best play and the simulation are checked on one session of 15 hands.

## The Game

Jacks or Better with one deck of 52. The player gets five cards, holds any of them, and the others are replaced once. The pay table: Royal Flush 813×, Straight Flush 58×, 4 of a Kind 26×, Full House 9×, Flush 6×, Straight 4×, 3 of a Kind 3×, 2 Pairs 2×, Pair of Jacks or Better 1×. Only the highest combination pays. The lowest stake is 0.01.

## How a Result Is Computed

1. The 52 cards in the order 2D, 2H, 2S, 2C, 3D, … AC are shuffled with Fisher-Yates from the last position down: position i is swapped with `j = value mod (i + 1)`, where the value comes from `HMAC-SHA256(key = serverSeed read as hex bytes, message = "clientSeed:nonce:cursor")` with cursor 0 for the first swap, read in steps of 8 hex characters with rejection sampling. This is the shuffle of Mines and Keno.
2. Positions 0 to 4 of the shuffled deck are the first hand.
3. Positions 5 to 9 replace the discarded cards from left to right.
4. The payout is the stake times the multiplier of the best combination, not rounded.

One hand uses one nonce. The first hand after a rotation has nonce 0. Code: [video-poker.mjs](../../provably-fair/video-poker.mjs). Specification: [Duel's verifier code](../../docs/provably-fair-2026-11-24.md), section "Video Poker", for steps 1 to 3.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the SHA-256 of the revealed seed's bytes is the hash shown before the first hand, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the hand after the draw of hand 15, the record and the Verify tab of each of the 15 hands, Duel's verifier for the first and the last hand and a third input | Passed: all 75 dealt and drawn cards reproduce with their suits, and Duel's verifier shows the same ten cards for each of the three nonces. Two standard screenshots do not apply, because the verifier shows the result and its code on one screen |
| 03-game-logic | The rules as the game shows them, and the game as it opens in a private window | Passed. The three setting screenshots do not apply |
| 04-rtp-payouts | Pay table, measured balances and rakeback, exact RTP with the best play | Passed: 99.900070 % before the rakeback |
| 05-simulation | 100,000 simulated shuffles | Passed: one chi-squared test of the card at each of the first 10 positions, result in `simulation.json` |
| 06-production | One hand record with a gain and one with a loss | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620. Five do not apply |
| 09-history | Log of this audit | Started 2026-11-25 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of this repository:

- `node duel/audits/video-poker/02-rng/verify.mjs` checks every reference case: the commitment, each result and each payout
- `node duel/audits/video-poker/04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` in `04-rtp-payouts`
- `node duel/audits/video-poker/05-simulation/simulate.mjs [deals]` (default 100,000 deals) runs the simulation and writes `05-simulation/simulation.json`. With an argument it only prints the result

`node duel/audits/video-poker/run.mjs` runs all three in order and fails if one fails.

## The Session of 2026-11-25

- Client seed `fgvideopoker20261125wto4`, set before the first hand. Server seed hash before play: `c9a4670a…2045`.
- 15 hands of 0.01 USD, nonces 0 to 14, held by a simple strategy: one flush, one three of a kind, four two pairs, three pairs of jacks or better, six losses.
- Revealed server seed after the rotation: `26c8f90e…4116`. The SHA-256 of its bytes is the hash shown before play.
- Every dealt card and every replacement reproduces, suits included.
- The nine winning hands paid exactly 6, 3, 2 and 1 times the stake of 0.0100160256 USDT, to ten decimals.
- The Zero Edge rakeback pool grew by exactly 0.1 % of the 15 stakes.
- Duel's verifier shows the same first five and next five cards as our code for nonces 0, 6 and 14.

## Findings

1. **The pay table returns 99.900070 % with the best play, and the rakeback adds 0.1 %.** We computed the best hold for each of the 2,598,960 first hands. The same code gives 99.5439 % for the usual 9/6 Jacks or Better table (800/50/25/9/6/4/3/2/1), the published value. Duel raised the royal flush to 813, the straight flush to 58 and four of a kind to 26 to reach 99.9 %. With the rakeback a player who plays perfectly gets 100.00007 %.
2. **Zero Edge holds only for perfect play.** The rakeback is 0.1 % of the stake. A player who holds the wrong cards loses more, and Duel's leaderboard rules say Video Poker mistakes are not counted.
3. **The pay table shows exact multipliers.** Every payout was the shown multiplier times the stake.
4. **The deck is shuffled without bias.** The shuffle uses rejection sampling like Mines and Keno.

