# Gamdom Mines

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 15 rounds.

## The Game

A board of 25 tiles hides 1 to 24 mines. The player opens tiles one by one and can cash out after any safe tile. The multiplier grows with every safe tile. A mine ends the round and the stake is lost. The lowest stake is 0.01.

## How a Result Is Computed

1. `hex = HMAC-SHA512(key = serverSeed, message = "clientSeed-nonce")`, 128 hex characters
2. One float per mine from 4 hex characters (16 bits): `float = value / 65536`
3. Mine i takes `floor(float × (25 − i))` as a place in the list of positions not taken yet. The position there becomes a mine and is swapped to the end of the list. Positions run from 0 to 24, the game numbers its tiles 1 to 25.
4. `multiplier = (25 / gems) × (24 / (gems − 1)) × …` over the safe tiles, times 0.99, rounded to four decimals
5. The payout goes through Gamdom's coins, 1,500 to the US dollar: `floor(stake in coins × multiplier)` coins, converted back to units of 0.000001 and rounded.

The first round after a rotation has nonce 1. Code: [mines.mjs](../../provably-fair/mines.mjs). Specification: [Gamdom's sample code](../../docs/provably-fair-2026-11-24.md), "Sample Code", section "Mines". Steps 1 to 4 are in that code. Step 5 is not; it follows from the server's answers and reproduces every round of the session.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first round, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the board after round 15, the bet record of each of the 15 rounds, Gamdom's verifier for the first and the last round and for the precision test | Passed: the mines of all 15 rounds reproduce, Gamdom's verifier shows the same mines, and the precision test with 24 mines uses all 24 floats. Two standard screenshots do not apply, because the verifier shows no calculation steps |
| 03-game-logic | The setup at 1, 24 and 7 mines | Passed: the multiplier the server sent after every safe tile is the one of the code. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | Payout rule, limits, RTP of all 300 plans | Passed: 98.998 % to 99.005 % |
| 05-simulation | 10,000,000 simulated rounds with 3 mines | Passed: one chi-squared test of the position of the first mine against the exact 16-bit counts, result in `simulation.json` |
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
node gamdom/audits/mines/02-rng/verify.mjs
node gamdom/audits/mines/04-rtp-payouts/rtp.mjs
node gamdom/audits/mines/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the seed commitment and reproduces every bet of the session. It exits with 1 on any failure.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes the files in `04-rtp-payouts/`.
- `05-simulation/simulate.mjs` simulates rounds with real HMAC results and fresh random server seeds and writes `05-simulation/simulation.json` and the charts, 10,000,000 rounds by default. With a number given as an argument it only prints the result.

`node gamdom/audits/mines/run.mjs` runs all three in order. The seed pair of this audit is also in [seeds.csv](seeds.csv).

## The Session of 2026-11-24

- Client seed `fgmines202611248qom`, set before the first round. Server seed hash before play: `7bf571aa…024e`.
- 15 rounds of 0.01 USDT, nonces 1 to 15, with 1 to 24 mines and 1 to 10 picks. 6 rounds were cashed out, 9 hit a mine.
- Revealed server seed after the rotation: `b201b631…4e39`. Its SHA-256 is the hash shown before play. The next hash shown before play, `12801d35…a77f`, became the active hash after the rotation.
- Every round reproduces: the mines the server reveals at the end, which picks were safe, the multiplier after every safe pick, the payout in coins and in units.
- The wallet the server sends when a round starts is always the wallet of the round before plus its payout minus the stake.
- Gamdom's verifier shows the same mines as our code for the first round, the last round and the precision test.

## Findings

1. **The mines are drawn from 16-bit numbers.** 65,536 values do not split evenly over 25 positions: 11 positions are the first mine in 2,622 of 65,536 cases, 14 in 2,621. The difference is 0.04 %. Stake and Shuffle use 32 bits.
2. **The wallet in the answers to the picks jumps.** The server sends a wallet with every pick. Within one round it shows values from other moments, for example 5,432,904, 5,452,904 and 5,422,904 units in round 7. Only the wallet in the answer that starts a round follows the payouts.

## Notes

- Gamdom presents its originals as zero edge: the game pays 99 %, and Gamdom states the remaining 1 % is returned through rakeback and bonuses. This audit measures against 99 %. The code pays 0.99 times the fair multiplier, rounded to four decimals, which gives 98.998 % to 99.005 %. Payouts are settled in whole coins (1,500 coins to the US dollar). The blog says "Now running at an outstanding 100% RTP, Gamdom Mines".
- Gamdom raised the house edge from 0.1 % to 1 % on 2025-12-27. Gamdom's verifier says "For game results before 27.12.2025 21:00 UTC see" another sandbox. Its code is the same except `HOUSE_EDGE = 0.001`, where it is `0.01` today. The blog post on 100 % RTP, which names Mines, was published on 2025-11-20.
- The bet record shows the stake, the multiplier paid and the payout. It does not show the mines.
- The server reveals the mines in its answer when the round ends, and only then.

