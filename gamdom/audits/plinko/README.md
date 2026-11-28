# Gamdom Plinko

Status: audited. The commitment, the random numbers, the 27 tables, the payouts and the simulation are checked on one session of 15 bets.

## The Game

A ball drops through 8 to 16 rows of pins and lands in one of rows + 1 buckets. Each bucket has a multiplier, set by the risk (Low, Medium, High) and the number of rows. The highest is 1,000× at High with 16 rows. The lowest stake is 0.10.

## How a Result Is Computed

1. `hex = HMAC-SHA512(key = serverSeed, message = "clientSeed-nonce")`, 128 hex characters
2. Read the hex in steps of 10 characters (40 bits) and take the first value up to 1,000,000,000,000
3. `number = value mod 1,000,000`
4. The bucket is the first whose cumulative bound in the table of the row count is not below `number`. The bounds are the chances of a fair board in millionths, rounded.
5. `payout = ceil(stake × multiplier)` in units of 0.000001, in double precision

The first bet after a rotation has nonce 1. Code: [plinko.mjs](../../provably-fair/plinko.mjs). Specification: [Gamdom's sample code](../../docs/provably-fair-2026-11-24.md), "Sample Code", section "Plinko". Steps 1 to 4 and the tables are in that code. Step 5 is not; it follows from the server's answers and reproduces every bet of the session.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the board after bets 1 and 15, the bet record of each of the 15 bets, Gamdom's verifier for the first and the last bet and for the precision test | Passed: all 15 buckets reproduce, Gamdom's verifier shows the same buckets, and the precision test shows that a first value above 10¹² is skipped. Two standard screenshots do not apply, because the verifier shows no calculation steps |
| 03-game-logic | One screenshot of the board for each of the 27 settings | Passed: every table the game shows is the table in the code. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | Payout rule, the 27 tables read from the game, exact RTP of every table | Passed: RTP 98.91 % to 99.15 % |
| 05-simulation | 10,000,000 simulated drops on 16 rows | Passed: one chi-squared test of the 17 buckets against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-24 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the repository root, with Node 20 or newer and no packages to install. Each step is its own script:

```
node gamdom/audits/plinko/02-rng/verify.mjs
node gamdom/audits/plinko/04-rtp-payouts/rtp.mjs
node gamdom/audits/plinko/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the seed commitment and reproduces every bet of the session. It exits with 1 on any failure.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes the files in `04-rtp-payouts/`.
- `05-simulation/simulate.mjs` simulates rounds with real HMAC results and fresh random server seeds and writes `05-simulation/simulation.json` and the charts, 10,000,000 rounds by default. With a number given as an argument it only prints the result.

`node gamdom/audits/plinko/run.mjs` runs all three in order. The seed pair of this audit is also in [seeds.csv](seeds.csv).

## The Session of 2026-11-24

- Client seed `fgplinko20261124ivan`, set before the first bet. Server seed hash before play: `ad9e692f…c537`.
- 15 bets of 0.10 USDT, nonces 1 to 15, at all three risks and every row count from 8 to 16. 5 bets paid more than the stake, 3 paid it back, 7 paid less.
- Revealed server seed after the rotation: `28b68fe4…b868`. Its SHA-256 is the hash shown before play. The next hash shown before play, `8cebfb06…070e`, became the active hash after the rotation.
- Every bet reproduces: the bucket, the multiplier, the payout in units of 0.000001 and the wallet after the bet, which the server sends with its answer.
- Gamdom's verifier shows the same bucket as our code for the first bet, the last bet and the precision test.

## Findings

1. **The bounds of the buckets are rounded, which moves the RTP by up to 0.06 %.** The chance of each bucket is the chance of a fair board in millionths, rounded. High with 16 rows returns 98.92 % with the rounded bounds and would return 98.98 % on a fair board.
2. **The payout is rounded up, a little in the player's favour.** `ceil(stake × multiplier)` in double precision makes 0.10 at 1.1× into 110,000.00000000001 units, paid as 0.110001 (bets 1 and 5). Every other payout of the session was exact.
3. **The verifier is the sample code on CodeSandbox.** The Verify bet link of a bet record opens it. It shows the bucket and the multiplier and nothing else.

## Notes

- Gamdom presents its originals as zero edge: the game pays 99 %, and Gamdom states the remaining 1 % is returned through rakeback and bonuses. This audit measures against 99 %. The 27 tables return 98.91 % (Medium, 8 rows) to 99.15 % (High, 11 rows), different amounts because the multipliers are rounded to one decimal. Gamdom's blog post on Zero Edge says "Now boosted to a massive 100% RTP, Gamdom Plinko".
- Gamdom lowered the tables on 2025-12-27. Gamdom's verifier says "For game results before 27.12.2025 21:00 UTC see" another sandbox. Its tables pay more: High with 8 rows paid 30.1× at the edges where it pays 29× today, Medium with 16 rows 111× where it pays 110×. Those tables return 99.86 % to 99.92 %. The blog post on 100 % RTP was published on 2025-11-20, five weeks before. The bounds of the buckets are the same in both versions.
- The game writes 1,000 as "1k" on the board of High with 16 rows.
- `number` comes from the value up to 10¹² modulo 10⁶, so number 0 has 1,000,001 of the 10¹² + 1 accepted values and every other number 1,000,000. The exact RTP counts that.
- The server's answer holds the bucket, the multiplier, the payout in coins and in units, the wallet and a point where the ball starts, which only steers the animation.

