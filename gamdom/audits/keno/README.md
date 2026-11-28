# Gamdom Keno

Status: audited. The commitment, the random numbers, the 40 payout rows, the payouts and the simulation are checked on one session of 15 bets.

## The Game

The player picks 1 to 10 of the numbers 1 to 40 and a risk (Classic, Low, Medium, High). The game draws 10 numbers. The payout depends on the risk, on how many numbers were picked and on how many of them were drawn. The lowest stake is 0.10.

## How a Result Is Computed

1. `hex = HMAC-SHA512(key = serverSeed, message = "clientSeed-nonce")`, 128 hex characters
2. Ten floats of 4 hex characters (16 bits) each: `float = value / 65536`
3. Draw i takes `floor(float × (40 − i))` as a place in the list of numbers not drawn yet. The number there is drawn and swapped to the end of the list.
4. The multiplier is the entry of the payout row for the risk and the count of picked numbers, at the count of hits.
5. The payout goes through Gamdom's coins, 1,500 to the US dollar, cut to whole coins, as in Slide and Mines.

The first bet after a rotation has nonce 1. Code: [keno.mjs](../../provably-fair/keno.mjs). Specification: [Gamdom's sample code](../../docs/provably-fair-2026-11-24.md), "Sample Code", section "Keno". Steps 1 to 4 are in that code.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the board after bets 1 and 15, the bet record of each of the 15 bets, Gamdom's verifier for the first and the last bet and for a third input | Passed: all 15 draws reproduce, and Gamdom's verifier shows the same numbers. Two standard screenshots do not apply, because the verifier shows no calculation steps |
| 03-game-logic | One screenshot of the payout row for each of the 40 settings | Passed: every row the game shows is the row in the code. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | The 40 rows read from the game, exact RTP of every row | Passed: RTP 98.65 % to 99.07 % |
| 05-simulation | 10,000,000 simulated draws | Passed: one chi-squared test of the first drawn number against the exact 16-bit counts, result in `simulation.json` |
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
node gamdom/audits/keno/02-rng/verify.mjs
node gamdom/audits/keno/04-rtp-payouts/rtp.mjs
node gamdom/audits/keno/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the seed commitment and reproduces every bet of the session. It exits with 1 on any failure.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes the files in `04-rtp-payouts/`.
- `05-simulation/simulate.mjs` simulates rounds with real HMAC results and fresh random server seeds and writes `05-simulation/simulation.json` and the charts, 10,000,000 rounds by default. With a number given as an argument it only prints the result.

`node gamdom/audits/keno/run.mjs` runs all three in order. The seed pair of this audit is also in [seeds.csv](seeds.csv).

## The Session of 2026-11-24

- Client seed `fgkeno20261124i1xz`, set before the first bet. Server seed hash before play: `9fbf95d5…d737`.
- 15 bets of 0.10 USDT, nonces 1 to 15, at all four risks with 1 to 10 numbers picked. 6 bets paid something, 9 nothing.
- Revealed server seed after the rotation: `1aa7486e…7245`. Its SHA-256 is the hash shown before play. The next hash shown before play, `2fc77695…aad7`, became the active hash after the rotation.
- Every bet reproduces: the ten drawn numbers in order, the hits, the multiplier, the payout and the wallet after the bet, which the server sends with its answer.
- Gamdom's verifier shows the same numbers as our code for the first bet, the last bet and a third input. The third input is the revealed server seed of the session with client seed `fairgambling` and nonce 1 (`02-rng/06-precision-test.png`).

## Findings

1. **The payout rows are the rows of Shuffle Keno.** All 40 multipliers are the same as in Shuffle's game, and so are the 40 RTPs ([Shuffle Keno](../../../shuffle/audits/keno/README.md)).
2. **The draws come from 16-bit numbers.** 65,536 values do not split evenly over 40 numbers: as the first number drawn, 16 numbers come up 1,639 times in 65,536 and 24 numbers 1,638 times. The difference is 0.06 %. Stake and Shuffle use 32 bits.
3. **The verifier links an older version that is the same.** It says "For game results before 20.11.2025 13 CET see" a sandbox titled "keno-verifier-99". Its game code is the same as today's.

## Notes

- Payouts are settled in whole coins (1,500 coins to the US dollar). Every payout of the session was a whole number of coins.
- Gamdom presents its originals as zero edge: the game pays 99 %, and Gamdom states the remaining 1 % is returned through rakeback and bonuses. This audit measures against 99 %. The 40 rows return 98.65 % (Medium and High with 2 numbers) to 99.07 % (Low with 9 numbers), the same spread around 99 % as Shuffle Keno. The blog post on Zero Edge says "Now boosted to 100% RTP, Gamdom Keno".

