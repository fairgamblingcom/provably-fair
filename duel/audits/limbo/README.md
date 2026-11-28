# Duel Limbo

Status: audited. The commitment, the random numbers, the payouts, the limits, the Zero Edge rakeback and the simulation are checked on one session of 15 bets.

## The Game

The player sets a target multiplier from 1.01× to 100,000× and wins the target when the result of the round reaches it. The game shows the win chance next to the target: 49.95 % at 2.00×. The lowest stake is 0.01.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed read as hex bytes, message = "clientSeed:nonce")`
2. `value` = the first 8 hex characters (32 bits)
3. `roll = 2³² / (value + 1)`, cut to six decimals, at least 1
4. `result = roll × (1 − edge)`, cut to six decimals, at least 1. The edge is 0.1 %, the edge Duel lists for Limbo under Zero Edge. The game shows the result cut to two decimals.
5. The bet wins when the result reaches the target, and pays the target times the stake.

The first bet after a rotation has nonce 0. Code: [limbo.mjs](../../provably-fair/limbo.mjs). Specification: [Duel's verifier code](../../docs/provably-fair-2026-11-24.md), "Calculation Code of the Verifier", section "Limbo". Steps 1 to 4 are in that code, which takes the edge of the bet as an input set to 0. Step 4 with 0.1 % and step 5 follow from the bets of the session.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the SHA-256 of the revealed seed's bytes is the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the game after bets 1 and 15, the record and the Verify tab of each of the 15 bets, Duel's verifier for the first and the last bet and a third input | Passed: all 15 results reproduce, and Duel's verifier shows the same rolls before the edge. Two standard screenshots do not apply, because the verifier shows the result and its code on one screen |
| 03-game-logic | The lowest, the highest and an odd target, a test of the limit, and the game as it opens in a private window | Passed |
| 04-rtp-payouts | Payout rule, limits, exact RTP of 100,359 targets | Passed: 99.898 % to 99.900 % before the rakeback |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the 32-bit value in 1,000 bins, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-24 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of this repository:

- `node duel/audits/limbo/02-rng/verify.mjs` checks every reference case: the commitment, each result and each payout
- `node duel/audits/limbo/04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` in `04-rtp-payouts`
- `node duel/audits/limbo/05-simulation/simulate.mjs [rounds]` (default 10,000,000 rounds) runs the simulation and writes `05-simulation/simulation.json`. With an argument it only prints the result

`node duel/audits/limbo/run.mjs` runs all three in order and fails if one fails.

## The Session of 2026-11-24

- Client seed `fglimbo20261124nilu`, set before the first bet. Server seed hash before play: `9205595e…3916`, the next hash shown during the Dice session: Duel uses one seed pair for all its games.
- 15 bets of 0.01 USD, nonces 0 to 14, at targets from 1.01× to 1,000×. 9 bets won, 6 lost.
- Revealed server seed after the rotation: `7ac192cb…a80c`. The SHA-256 of its bytes is the hash shown before play.
- Every bet reproduces: the result the game showed and the record shows, win or loss, and for every bet the payout from the balance: exactly the target times the stake.
- Duel's verifier shows the same roll before the edge for the first bet, the last bet and a third input.

## Findings

1. **Zero Edge holds, as a rakeback.** The game takes 0.1 % out of every result, so a target returns 99.90 %; for the highest targets the cut to six decimals brings it to 99.898 %. Duel's data lists Limbo with "house_edge_percentage 0.1" under Zero Edge, and the rakeback pool grew by exactly 0.1 % of the wagers: 0.0003 after the 0.30 of Dice and Limbo. Game and rakeback together return about 100 %.
2. **The verifier shows another number than the game.** It shows the roll before the edge, 1.403682× for bet 1, with the note "subject to change depending on the size of the bet and the scaling edge applied". The game and the record showed 1.40×, the result after the edge. The verifier code has the edge as an input set to 0 and does not say which edge a bet had.
3. **The win chance the game shows is 0.999 divided by the target.** 49.95 % at 2×, 9.99 % at 10×. That is the chance of the result after the edge, and it says plainly that the game holds back 0.1 %, which the Zero Edge window does not.

## Open

- The edge on larger stakes: the economics changelog sets a scaling edge above the Zero Edge limits.
