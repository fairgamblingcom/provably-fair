# Duel Keno

Status: audited. The commitment, the draws, the 40 payout rows, the payouts and the simulation are checked on one session of 15 bets.

## The Game

The player picks 1 to 10 of the numbers 1 to 40 and a risk (Classic, Low, Medium, High). The game draws 10 numbers. The payout depends on the risk, the count of picked numbers and the count of hits. The lowest stake is 0.01.

## How a Result Is Computed

1. The 40 numbers are shuffled exactly as the tiles of Mines: Fisher-Yates from the last position down, each swap from `HMAC-SHA256(key = serverSeed read as hex bytes, message = "clientSeed:nonce:cursor")` with rejection sampling.
2. The drawn numbers are the first 10 positions of the shuffle plus one, in that order.
3. A bet pays the multiplier for its risk, picks and hits from Duel's keno config, not rounded.

The first bet after a rotation has nonce 0. Code: [keno.mjs](../../provably-fair/keno.mjs) and [shuffle.mjs](../../provably-fair/shuffle.mjs). Specification: [Duel's verifier code](../../docs/provably-fair-2026-11-24.md), section "Keno", for steps 1 and 2. The multipliers are not in the verifier; the game loads them from `/api/v2/keno/config`, and they are in `04-rtp-payouts/multipliers.json`.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the SHA-256 of the revealed seed's bytes is the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the board after bets 1 and 15, the record and the Verify tab of each of the 15 bets, Duel's verifier for the first and the last bet and a third input | Passed: all 15 draws reproduce, and Duel's verifier marks the same numbers. Two standard screenshots do not apply, because the verifier shows the result and its code on one screen |
| 03-game-logic | The lowest, the highest and an odd setting, and the game as it opens in a private window | Passed |
| 04-rtp-payouts | The multipliers and chances from Duel's config, exact RTP of all 40 rows | Passed: 99.9 % for every row before the rakeback |
| 05-simulation | 300,000 simulated draws | Passed: one chi-squared test of how often each number is drawn, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-24 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of this repository:

- `node duel/audits/keno/02-rng/verify.mjs` checks every reference case: the commitment, each result and each payout
- `node duel/audits/keno/04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` in `04-rtp-payouts`
- `node duel/audits/keno/05-simulation/simulate.mjs [rounds]` (default 300,000 draws) runs the simulation and writes `05-simulation/simulation.json`. With an argument it only prints the result

`node duel/audits/keno/run.mjs` runs all three in order and fails if one fails.

## The Session of 2026-11-24

- Client seed `fgkeno20261124u7vt`, set before the first bet. Server seed hash before play: `6375ca59…ca93`.
- 15 bets of 0.01 USD, nonces 0 to 14, at all four risks with 1 to 10 numbers picked.
- Revealed server seed after the rotation: `24db2648…d5c7`. The SHA-256 of its bytes is the hash shown before play.
- Every bet reproduces: the drawn numbers, the hits and the multiplier the record shows. The payouts of a bet reach the balance a bet late at times; the sum of all payouts of the session is the sum of the multipliers times the stakes, to eight decimals.
- Duel's verifier marks the same ten numbers as our code for the first bet, the last bet and a third input.

## Findings

1. **Zero Edge holds, as a rakeback.** Each of the 40 rows returns exactly 99.9 %, and the rakeback pool takes the other 0.1 %. The rows are the familiar Keno rows of Stake, Shuffle and Gamdom, scaled to 99.9 %: Classic with one number pays 3.996 where the others pay 3.96.
2. **The draws are without bias.** The shuffle skips the values that would favour some numbers. Stake, Shuffle and Gamdom draw from floats with a small bias.

