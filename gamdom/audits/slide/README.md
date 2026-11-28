# Gamdom Slide

Status: audited. The commitment, the random numbers, the payouts, the limits and the simulation are checked on one session of 15 bets.

## The Game

Slide is a Limbo. The player sets a target multiplier, and the bet pays the target when the result of the round reaches it. Gamdom's own address for the game is `ours_limbo`, and the sample code linked for Slide is titled "limbo-verifier". The lowest target is 1.01×. The highest is the largest win, 500,000 USD, divided by the stake: 5,000,000× at the lowest stake of 0.10.

## How a Result Is Computed

1. `hex = HMAC-SHA512(key = serverSeed, message = "clientSeed-nonce")`, 128 hex characters
2. Read the hex in steps of 10 characters (40 bits) and take the first value up to 1,000,000,000,000
3. `num = value mod (2³² − 1)`
4. `result = 2³² / (num + 1) × 0.99`, rounded to four decimals
5. The bet wins when `result ≥ target`. The payout goes through Gamdom's coins, 1,500 to the US dollar: `floor(stake in coins × target)` coins, converted back to units of 0.000001 and rounded.

The first bet after a rotation has nonce 1. Code: [slide.mjs](../../provably-fair/slide.mjs). Specification: [Gamdom's sample code](../../docs/provably-fair-2026-11-24.md), "Sample Code", section "Slide". Steps 1 to 4 are in that code. Step 5 is not; it follows from the server's answers and reproduces every bet of the session.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the game after bets 1 and 15, the bet record of each of the 15 bets, Gamdom's verifier for the first and the last bet and for the precision test | Passed: all 15 results reproduce, Gamdom's verifier shows the same results, and the precision test shows that a first value above 10¹² is skipped. Two standard screenshots do not apply, because the verifier shows no calculation steps |
| 03-game-logic | The lowest, the highest and an odd target, a test of the limit | Passed. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | Payout rule, limits, exact RTP of 100,752 targets, and the lowest and highest RTP of all 499,999,900 targets from 1.01× to 5,000,000× | Passed: RTP 98.9556 % to 99.0761 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of `num` in 1,000 bins against the exact weights, result in `simulation.json` |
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
node gamdom/audits/slide/02-rng/verify.mjs
node gamdom/audits/slide/04-rtp-payouts/rtp.mjs
node gamdom/audits/slide/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the seed commitment and reproduces every bet of the session. It exits with 1 on any failure.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes the files in `04-rtp-payouts/`.
- `05-simulation/simulate.mjs` simulates rounds with real HMAC results and fresh random server seeds and writes `05-simulation/simulation.json` and the charts, 10,000,000 rounds by default. With a number given as an argument it only prints the result.

`node gamdom/audits/slide/run.mjs` runs all three in order. The seed pair of this audit is also in [seeds.csv](seeds.csv).

## The Session of 2026-11-24

- Client seed `fgslide20261124yrba`, set before the first bet. Server seed hash before play: `c733c66a…a5ee`.
- 15 bets of 0.10 USDT, nonces 1 to 15, at targets from 1.01× to 100×. 8 bets won, 7 lost.
- Revealed server seed after the rotation: `c79e39a8…6ba7`. Its SHA-256 is the hash shown before play. The next hash shown before play, `7d102399…4916`, became the active hash after the rotation.
- Every bet reproduces. For bets 3 to 15 the server's answer holds the result to four decimals, the nonce, the payout in coins and in units and the wallet after the bet; all match. Bets 1 and 2 went out before the answer was read: bet 1 showed 1.80 for a result of 1.8092, and the wallet of both matches the payout.
- Gamdom's verifier shows the same result as our code for the first bet, the last bet and the precision test.

## Findings

1. **The RTP is about 99.07 %, slightly more than the 0.99 in the code.** Taking a value up to 10¹² modulo 2³² − 1 makes every `num` below 3,567,587,561 come from 233 of the accepted values and every other `num` from 232. Those are the results above about 1.19×, so every target from 1.20× to about 1,000,000× returns 99.07 %. Below 1.20× it falls toward 99.01 % at 1.01×, and the highest targets, where only a few hundred `num` win, return down to 98.9556 %, at 4,996,495.45×. That is the lowest of all 499,999,900 targets from 1.01× to 5,000,000×.
2. **The bet record does not show the result of the round.** It shows the stake, the target as "Multi" and the payout. A win at 1.01× is shown as x1.01 with a payout of 0.10, where 1.00667× was paid (`02-rng/01c-bet-04-record.png`). The result itself is only in the server's answer and on the game while the round is shown.
3. **The minimum bet is 0.10, ten times that of Dice.** The game says "The minimum bet is $0.10" below it, and the server sends `minBet 0.1` with every answer.
4. **The verifier is the sample code on CodeSandbox, titled "limbo-verifier".** The Verify bet link of a bet record opens it. It shows the result and nothing else.

## Notes

- Payouts are settled in whole coins (1,500 coins to the US dollar).
- The bet is sent over HTTP to `/_proxied/games/limbo/client-api/limbo/bet` with the target, the stake in units and a session token. The answer holds `resultMultiplier`, `nonce`, `winCoins`, `winInUnit` and the wallet. The session token is not stored in this repository.
- The bet record cuts the server seed off in its field. The whole seed is the value of the field and is what the reference cases hold.
- Before the session the seed pair was rotated twice without a bet in between. The screenshot of the seeds before play was taken after that.

## Open

- No bet of the session had a result equal to its target. This audit counts it as a win, as Gamdom's verifier code does not decide it.
