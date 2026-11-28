# Duel Hilo

Status: audited. The commitment, the cards, the guesses offered, the payouts and the simulation are checked on one session of 15 rounds.

## The Game

The player sees a start card and guesses whether the next card is higher or lower. Each right guess raises the multiplier of the round; a wrong guess loses the stake. The player can skip a card and cash out after any right guess. The ace is the lowest card, the king the highest. The lowest stake is 0.01.

## How a Result Is Computed

1. The start card is chosen by the player: Skip Card before the bet shows another one and uses no nonce.
2. Every further card is its own draw from a full deck of 52: `digest = HMAC-SHA256(key = serverSeed read as hex bytes, message = "clientSeed:nonce:cursor")`, cursor 0 for the first card after the start card, 1 for the next, and so on. A skipped card uses its cursor too.
3. The digest is read in steps of 8 hex characters (32 bits). The first value below 52 × ⌊2³² / 52⌋ is taken modulo 52 and picks the card from the list 2D, 2H, 2S, 2C, 3D, … AC.
4. On the cards 2 to Q the guesses are "Higher or Same" and "Lower or Same". On the ace they are "Higher" and "Same", on the king "Same" and "Lower".
5. A right guess multiplies the round by 13 divided by the number of ranks that win it: 13/9 for "Higher or Same" on a 5. The cashout pays the stake times the product, not rounded.

One round uses one nonce. The first round after a rotation has nonce 0. Code: [hilo.mjs](../../provably-fair/hilo.mjs). Specification: [Duel's verifier code](../../docs/provably-fair-2026-11-24.md), section "Hilo", for steps 2 and 3. Steps 1, 4 and 5 are read from the game and the balance.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the SHA-256 of the revealed seed's bytes is the hash shown before the first round, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the cards after rounds 1 and 15, the record and the Verify tab of each of the 15 rounds, Duel's verifier for the first and the last round and a third input | Passed: all 22 cards reproduce, and Duel's verifier lists the same 50 next cards for each of the three nonces. Two standard screenshots do not apply, because the verifier shows the result and its code on one screen |
| 03-game-logic | The guesses offered on an ace, a king and a 7, and the game as it opens in a private window | Passed: the chances are 12/13 and 1/13 on the ace and the king and 7/13 for both guesses on the 7 |
| 04-rtp-payouts | Payout rule, measured payouts, exact RTP of all 26 guesses | Passed: 100 % for every guess before the rakeback |
| 05-simulation | 1,000,000 simulated cards | Passed: one chi-squared test of the 52 cards against equal chances, result in `simulation.json` |
| 06-production | One round record with a gain and one with a loss | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-24 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of this repository:

- `node duel/audits/hilo/02-rng/verify.mjs` checks every reference case: the commitment, each result and each payout
- `node duel/audits/hilo/04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` in `04-rtp-payouts`
- `node duel/audits/hilo/05-simulation/simulate.mjs [cards]` (default 1,000,000 cards) runs the simulation and writes `05-simulation/simulation.json`. With an argument it only prints the result

`node duel/audits/hilo/run.mjs` runs all three in order and fails if one fails.

## The Session of 2026-11-24

- Client seed `fghilo20261124mqpm`, set before the first round. Server seed hash before play: `fae93df4…8913`.
- 15 rounds of 0.01 USD, nonces 0 to 14, with one to three guesses each, skips included. Four rounds were cashed out (1.44×, 1.44×, 3.52×, 2.16× as shown), eleven were lost.
- Revealed server seed after the rotation: `5008ce0b…ab65`. The SHA-256 of its bytes is the hash shown before play.
- Every card reproduces, and the guesses offered before every step are the ones our rule gives.
- The four payouts are exactly 13/9, 13/9, 169/48 and 13/6 times the stake of 0.0100122149 USDT, to ten decimals.
- Duel's verifier shows the same 50 next cards as our code for nonces 0, 8 and 14.

## Findings

1. **Hilo pays the fair odds, without any edge.** A guess that wins on 9 of 13 ranks pays 13/9 = 1.4444×, the exact inverse of its chance. Every guess on every card returns 100.000 %. Dice, Limbo, Mines, Plinko and Keno pay 99.9 % and return the other 0.1 % as rakeback; Hilo needs no rakeback, and the pool did not grow during the 15 rounds.
2. **Duel's data lists Hilo with an edge of 0.1 % anyway.** `/api/v2/user/zero-edge-rakeback/status` gives `hilo_rounds` a `house_edge_percentage` of 0.1, like the other games. The payouts show no such edge.
3. **The cards and the record cut the multiplier, they do not round it.** 13/6 = 2.1667× is shown as 2.16×, 169/48 = 3.5208× as 3.52×, 13/12 = 1.0833× as 1.08×. The payout uses the exact value.
4. **The ace is the lowest card.** The verifier's code lists the cards from 2D to AC, which reads as if the ace were the highest. In the game the ace loses against "Higher or Same" on a 5 and wins "Lower or Same" on a 4.
5. **The cards are drawn without bias.** Each card is its own HMAC with rejection sampling, so every card has the chance 1/52, whatever came before.

