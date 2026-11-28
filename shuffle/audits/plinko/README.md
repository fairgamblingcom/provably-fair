# Shuffle Plinko

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 15 bets.

## The Game

The player picks a risk (low, medium or high) and a board of 8 to 16 rows and drops a ball. At every row the ball goes left or right. It lands in one of the buckets under the last row, a board with n rows has n + 1 of them, and the bet pays the stake times the multiplier of that bucket. The buckets at the edges pay the most, up to 1,000× at high risk with 16 rows, and the buckets in the middle pay less than the stake.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, round 0 first, and round 1 for a board with more than 8 rows
2. One float per row, each from four bytes: `float = b0/256 + b1/256² + b2/256³ + b3/256⁴`
3. `direction = floor(float × 2)`, 0 is left and 1 is right
4. `bucket = number of steps to the right`, bucket 0 is the leftmost
5. `multiplier = table[risk][rows][bucket]`

The first bet after a rotation has nonce 1. Code: [plinko.mjs](../../provably-fair/plinko.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Plinko". The byte and float steps are in "Implementation". The documentation gives steps 1 to 4 and passes a `cursor` to step 1 without stating its value. The session shows that the floats are read from the start. The tables of step 5 are in [04-rtp-payouts/payouts.json](04-rtp-payouts/payouts.json), each with its screenshot.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, the board after every bet, the bet record of each of the 15 bets, Shuffle's verifier for the first and the last bet and for seed 123 | Passed: all 15 bets reproduce. With every bet Shuffle's server sends the direction of the ball at every row, and all 178 directions are the ones our code computes. Shuffle's verifier shows the same multipliers. Three standard screenshots do not apply, the reasons are in `07-evidence/index.json` |
| 03-game-logic | The board with its multipliers for all 27 combinations of risk and rows at a bet amount of 0.1, and the description under the game | Passed: the tables in the code are the ones on the screenshots, and every bet of the session paid the multiplier of its bucket. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | The 27 multiplier tables, exact chance of every bucket and exact RTP of every setting | Computed: RTP 98.9063 % to 99.1602 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the direction at each of the 16 rows against one half, result in `simulation.json` |
| 06-production | The bet record of one bet that paid more than the stake and of one that paid less | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 13 standard screenshots and 75 extras, all 2880×1620. Three do not apply |
| 09-history | Log of this audit | Started 2026-11-22 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/plinko/02-rng/verify.mjs
node shuffle/audits/plinko/04-rtp-payouts/rtp.mjs
node shuffle/audits/plinko/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`, and checks what the game states in `04-rtp-payouts/` against the rule. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/plinko/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-22

- Client seed `fgplinko202611220a1n`, set before the first bet. Server seed hash before play: `7e53f9e1…2fcf`.
- 15 bets of 0.01 USDT, nonces 1 to 15, on every number of rows from 8 to 16 and at all three risks. 5 bets paid more than the stake (1.1×, 1.3× twice, 1.4× and 3×), 2 paid it back (1×) and 8 paid less (0.2× to 0.7×).
- Revealed server seed after the rotation: `904c80cc…4205`. Its SHA-256 is the hash shown before play. The next hash shown before play, `8774da97…10d5`, became the active hash after the rotation.
- Every bet reproduces: the direction at every row, the bucket, the multiplier and the payout of all 15.
- Shuffle's verifier shows the same multiplier as our code for the first bet (1.3×), the last bet (0.3×) and seed 123 at high risk with 16 rows (0.2×).
- The account balance moved by the payout minus the stake after every bet.

## Notes

- Shuffle's 27 tables are the same as the tables of Stake's Plinko at low, medium and high risk.
- The precision test does not apply: a direction depends on the first byte of its float alone.
- Shuffle's verifier shows the multiplier for a game, a client seed, a server seed, a nonce, a risk and a number of rows. It shows neither the path of the ball nor the bytes or the floats, so the two standard screenshots of the calculation steps do not apply. The directions in the server's answer to every bet take their place.
- The answer of Shuffle's server to a bet can be read in the network tab of the browser's developer tools.
- The game writes the highest multipliers of the widest boards without the x, for example 1000 and 130 at high risk with 16 rows.
- The bet record of a bet that paid less than the stake lists the payout, for example 0.003 for a bet of 0.01 at 0.3×. The bet history lists the same bet with the loss, −0.007.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.
- Before the session the seed pair was rotated once more without a bet in between. The screenshot of the seeds before play was taken after that.

## Open

- The description says the minimum bet is "From 0.10". The session placed 15 bets of 0.01 USDT. What the 0.10 refers to is not stated.
- The buckets at the edges. No bet of the session landed in one of the two outermost buckets on either side of its board. Their multipliers rest on the tables shown on the board.
