# Duel Beef

Status: audited. The commitment, the death points, the payout tables, the payouts, the rakeback and the simulation are checked on one session of 15 bets.

## The Game

A cow crosses a road lane by lane. Each lane raises the multiplier; a car on a lane ends the round and loses the stake. The player can cash out after any lane. Four difficulties: Easy (19 lanes), Medium (17), Hard (15) and Extreme (10). In Duel's data the game is called Cross Road. The lowest stake is 0.01.

## How a Result Is Computed

1. 20 positions are shuffled as in Mines: from the last position down, position i is swapped with `j = value mod (i + 1)`, where the value comes from `HMAC-SHA256(key = serverSeed read as hex bytes, message = "clientSeed:nonce:cursor")`, read in steps of 8 hex characters with rejection sampling.
2. The first 1 (Easy), 3 (Medium), 5 (Hard) or 10 (Extreme) positions are death points. The lowest one, plus 1, is the lane where the round ends.
3. A cash-out after lane s pays the stake times the multiplier for lane s in Duel's payout table, not rounded.

One bet uses one nonce. The first bet after a rotation has nonce 0. Code: [beef.mjs](../../provably-fair/beef.mjs). Specification: [Duel's verifier code](../../docs/provably-fair-2026-11-24.md), section "Beef", for steps 1 and 2. The payout tables are not in the verifier; the game loads them from `/api/v2/cross-road/config`, and they are in `04-rtp-payouts/payout-tables.json`.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the SHA-256 of the revealed seed's bytes is the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the board after bets 1 and 15, the record and the Verify tab of each of the 15 bets, Duel's verifier for the first and the last bet and a third input | Passed: all 15 death points reproduce, and Duel's verifier shows the same death points. Two standard screenshots do not apply, because the verifier shows the result and its code on one screen |
| 03-game-logic | The board at Easy, Extreme and Medium, and the game as it opens in a private window | Passed: the multipliers shown are the config's, rounded |
| 04-rtp-payouts | The payout tables and chances from Duel's config, measured balances and rakeback, exact RTP of every cash-out point | Passed: 99.2 % for each of the 61 cash-out points before the rakeback |
| 05-simulation | 1,000,000 simulated rounds at Easy | Passed: one chi-squared test of the death point against 1/20, result in `simulation.json` |
| 06-production | One bet record with a gain and one with a loss | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-25 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of this repository:

- `node duel/audits/beef/02-rng/verify.mjs` checks every reference case: the commitment, each result and each payout
- `node duel/audits/beef/04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` in `04-rtp-payouts`
- `node duel/audits/beef/05-simulation/simulate.mjs [rounds]` (default 1,000,000 rounds) runs the simulation and writes `05-simulation/simulation.json`. With an argument it only prints the result

`node duel/audits/beef/run.mjs` runs all three in order and fails if one fails.

## The Session of 2026-11-25

- Client seed `fgbeef202611256yef`, set before the first bet. Server seed hash before play: `095dae3f…b01`.
- 15 bets of 0.01 USD, nonces 0 to 14, at all four difficulties with 1 to 12 lanes planned. Nine were cashed out, six ended on a car.
- Revealed server seed after the rotation: `4d38d264…6ea8`. The SHA-256 of its bytes is the hash shown before play.
- Every death point reproduces, and each round ended exactly there or was cashed out before.
- The nine payouts are the config multipliers times the stake of 0.0100150225 USDT, to ten decimals: Easy after 3 lanes paid 1.16705882×, shown as 1.17×.
- The Zero Edge rakeback pool grew by exactly 0.8 % of the 15 stakes.
- Duel's verifier shows the same death point as our code for nonces 0 and 14 at Easy and nonce 5 at Medium.

## Findings

1. **Zero Edge holds, as a rakeback of 0.8 %.** Every cash-out point returns exactly 99.2 %: the multiplier is 0.992 divided by the chance to get there. Duel's data lists the game with an edge of 0.8 %, and 0.8 % of every stake went into the rakeback pool. Together that is 100 %.
2. **Beef takes eight times the edge of the other originals before the rakeback.** Dice, Limbo, Mines, Plinko, Keno and Video Poker pay 99.9 %. A player is only at zero edge once the rakeback is claimed.
3. **The chances in Duel's config are exact.** Each is the chance that none of the death points lies among the first lanes.
4. **The board and the record round the multiplier, the payout does not.** 1.16705882× is shown as 1.17×.
5. **The death points are drawn without bias.** The shuffle uses rejection sampling like Mines.

