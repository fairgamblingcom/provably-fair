# Stake Bars

Status: audited. The commitment, the random numbers, the multiplier tables, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

The board has 30 bars in six rows of five. Before the round the player picks 1 to 5 bars. Then every bar gets a multiplier, and the bet pays for the picked bars: the bet is split evenly over them, so the total multiplier is the sum of their multipliers divided by the number of picks. All 30 multipliers are revealed after the round. The four difficulties have their own tables: easy has 6 multipliers from 0.4× to 9×, medium 7 from 0.3× to 33×, hard 8 from 0.1× to 705× and expert 9 from 0× to 3,000×.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per bar, 30 in total, so the bytes run into round 3. Bar 1 is the top left one, and the bars are numbered row by row.
3. The multipliers of the difficulty are lined up from the lowest to the highest, each with a range as wide as its chance. The float of a bar picks the multiplier in whose range it falls. On easy that is 0.4× up to 0.35, 0.6× up to 0.70, 1.2× up to 0.85, 1.5× up to 0.93, 3× up to 0.98 and 9× above.
4. `total multiplier = sum of the multipliers of the picked bars / number of picks`

The first bet after a rotation has nonce 1. Code: [bars.mjs](../../provably-fair/bars.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Bars". The documentation refers to the game and to the calculation page for the multipliers and chances. Both are read there, one screenshot per multiplier.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, each of the 15 bets after its round and on its bet record, Stake's verifier with its calculation for the first and the last bet, the ranges on Stake's calculation page, two precision tests | Passed: all 450 bars of the 15 bets reproduce, Stake's own calculation shows the same bytes, the same floats and the same bars as our code, and both precision tests show that all four bytes are used |
| 03-game-logic | The game as it opens in a private window, every multiplier of every difficulty with the win chance the game states, and the board with 2 to 5 bars picked | Passed: the four tables with 30 rows are the tables in the code, and with more bars picked the game shows the multipliers divided by the number of picks |
| 04-rtp-payouts | The tables, the exact chance of every multiplier and the exact RTP of every difficulty over all 2³² floats | Passed: RTP 97.99997 % to 98.00000 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the multiplier of each of the 30 bars against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 84 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/bars/02-rng/verify.mjs
node stake/audits/bars/04-rtp-payouts/rtp.mjs
node stake/audits/bars/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/bars/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgbars20261121kqzd`, set before the first bet. Server seed hash before play: `1dd40759…c6e6`.
- 15 bets of 0.01 USDT, nonces 1 to 15: 4 on easy, 4 on medium, 4 on hard and 3 on expert, with 1 to 5 bars picked and 35 picked bars in all. One bet paid more than the bet, 1.53× with three bars on easy, and 14 paid less.
- Revealed server seed after the rotation: `f353ba66…5c69`. Its SHA-256 is the hash shown before play. The next hash shown before play, `4596b57a…370b`, became the active hash after the rotation.
- Every bet reproduces. After a round the game shows the value of all 30 bars: all 450 bars of the 15 bets carry the value our code computes from the seed, on the game and on the bet record. The total multiplier, the payout and the change of the balance match for all 15.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same bars as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The RTP is 98 %.** Each of the four tables returns exactly 98 % by its stated chances. Every bar has its own float and the same table, so the RTP is the same whichever bars are picked and however many. Counted over all 2³² floats it is 97.99997 % to 98.00000 %.
2. **Picking more bars does not change the return.** The bet is split evenly, so more bars only even out the result. With five bars on easy the highest possible total is still 9×, but all five bars must carry 9×.
3. **Stake pays the exact total.** In bet 4 the three picked bars carried 0.4×, 1.2× and 3×, a total of 1.5333…. The game showed 1.53× and paid 0.01533333 on a bet of 0.01.
4. **The value on a bar is cut, not rounded.** With several bars picked, a bar shows its multiplier divided by the number of picks, cut to two decimals: 1.5× with four picks is shown as 0.37×. The payout is not affected.
5. **All 30 bars are fixed before the pick matters.** They come from the seed pair and the nonce alone, and the game reveals all of them after the round. In bet 1 the picked bar carried 0.4× and the bar next to it 9×.
6. **Stake computes Bars with the full precision it documents.** The documentation says four bytes make one random number. Two test inputs with server seed `fairgambling` and client seed `barstest` show it. At nonce 884297 on easy the four bytes give 0.700000042 for the first bar, in the range of 1.2×, and the first three alone give 0.699999988, in the range of 0.6×. Stake's calculation page shows 1.2×. At nonce 5724234 on expert the four bytes give 0.999950038, in the range of 3,000×, and three bytes give 0.999949992, in the range of 1,200×. The page shows 3,000×.

## Notes

- A bet record shows the loss in the payout field when the total multiplier is below 1: a bet of 0.01 at 0.80× is listed with −0.002. The balance moved by −0.002, so the payout was 0.008.
- Stake's calculation page shows 1.4× with five picks as 0.27×. The game shows the same bar as 0.28×, which is the exact value.

## Open

- Coverage of the tables. The picked bars of the session carried 12 of the 30 multipliers, none above 3×. Among all 450 revealed bars 21 of the 30 multipliers came up, the highest being 9× on easy and 6× on the other difficulties. The multipliers from 12× up to 3,000× were not seen in the live game.
