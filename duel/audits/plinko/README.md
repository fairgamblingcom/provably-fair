# Duel Plinko

Status: audited. The commitment, the buckets, the 27 payout tables, the payouts and the simulation are checked on one session of 15 bets.

## The Game

A ball drops through 8 to 16 rows of pins and lands in one of rows + 1 buckets. The multipliers depend on the risk (Low, Medium, High) and the number of rows. The lowest stake is 0.01.

## How a Result Is Computed

1. For every row: `digest = HMAC-SHA256(key = serverSeed read as hex bytes, message = "clientSeed:nonce:row")`. The ball goes right when the first 8 hex characters (32 bits) are odd.
2. The bucket is the number of steps to the right.
3. A bet pays the multiplier of its bucket in Duel's payout table, with 8 decimals, not rounded.

The first bet after a rotation has nonce 0. Code: [plinko.mjs](../../provably-fair/plinko.mjs). Specification: [Duel's verifier code](../../docs/provably-fair-2026-11-24.md), section "Plinko", for steps 1 and 2. The payout tables are not in the verifier; the game loads them from `/api/v2/games/plinko/config`, and they are in `04-rtp-payouts/payout-tables.json`.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the SHA-256 of the revealed seed's bytes is the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the board after bets 1 and 15, the record and the Verify tab of each of the 15 bets, Duel's verifier for the first and the last bet and a third input | Passed: all 15 buckets reproduce, and Duel's verifier shows the same buckets. Two standard screenshots do not apply, because the verifier shows the result and its code on one screen |
| 03-game-logic | One screenshot of the board for each of the 27 settings, and the game as it opens in a private window | Passed: every board is its table rounded for display |
| 04-rtp-payouts | The payout tables from Duel's config, the boards as shown, exact RTP of every table | Passed: 99.9 % for every table before the rakeback |
| 05-simulation | 1,000,000 simulated drops on 16 rows | Passed: one chi-squared test of the buckets against the binomial chances, result in `simulation.json` |
| 06-production | One bet record with a gain and one with a loss | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-24 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of this repository:

- `node duel/audits/plinko/02-rng/verify.mjs` checks every reference case: the commitment, each result and each payout
- `node duel/audits/plinko/04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` in `04-rtp-payouts`
- `node duel/audits/plinko/05-simulation/simulate.mjs [rounds]` (default 1,000,000 drops) runs the simulation and writes `05-simulation/simulation.json`. With an argument it only prints the result

`node duel/audits/plinko/run.mjs` runs all three in order and fails if one fails.

## The Session of 2026-11-24

- Client seed `fgplinko20261124dtfv`, set before the first bet. Server seed hash before play: `6442ad2c…80e1`.
- 15 bets of 0.01 USD, nonces 0 to 14, at all three risks and row counts from 8 to 16.
- Revealed server seed after the rotation: `192808e2…fd77`. The SHA-256 of its bytes is the hash shown before play.
- Every bucket reproduces. Every payout is the table value to 8 decimals: 0.01 in bucket 5 of High with 8 rows paid 0.20169085 times the stake, where the board shows 0.2×. The payout of bet 1 reached the balance with bet 2; the sum of all payouts is the sum of the table values times the stakes.
- Duel's verifier shows the same bucket as our code for the first bet, the last bet and a third input.

## Findings

1. **Zero Edge holds, as a rakeback.** Each of the 27 tables returns exactly 99.9 %, and the rakeback pool takes the other 0.1 %, as in Dice, Limbo and Mines.
2. **The board shows rounded multipliers; the game pays more exact ones.** The board of Low with 8 rows shows 5.7×, 2.1×, 1.1×, 1×, 0.5× at the edges and the middle; the table pays 5.6518011, 2.11942541, 1.11017522, 1.0092502, 0.5046251. A bucket shown as 1× pays 1.0093×, one shown as 0.2× pays 0.2017×. The record shows the table value with two decimals (2.02× for a bucket shown as 2×).
3. **The buckets are drawn without bias.** Each row is one bit of its own HMAC, so the buckets follow the binomial chances exactly.
4. **The verifier counts the buckets differently from the record.** For 16 rows it shows "Bucket 6 of 16", the record "Bucket 9 of 17". There are 17 buckets.

