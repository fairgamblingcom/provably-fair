# Stake Cases

Status: audited. The commitment, the random numbers, the pay tables, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

A row of cases spins and stops on one case. Every case carries a multiplier, and the bet pays the bet amount times the multiplier of the winning case. The four difficulties have their own tables: easy has 7 multipliers from 0.1× to 23×, medium 11 from 0× to 115×, hard 15 from 0× to 1,000× and expert 19 from 0× to 10,000×. The game has no other settings.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. `float = b0/256 + b1/256² + b2/256³ + b3/256⁴` from the first four bytes of the digest
3. The multipliers of the difficulty are lined up from the lowest to the highest, each with a range as wide as its chance. The float picks the multiplier in whose range it falls. On easy that is 0.1× up to 0.41, 0.4× up to 0.76, 1.09× up to 0.86, 2× up to 0.93, 3× up to 0.97, 10× up to 0.99 and 23× above.

The first bet after a rotation has nonce 1. Code: [cases.mjs](../../provably-fair/cases.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Cases". The documentation refers to the pay table of the game and to the calculation page for the multipliers and chances. Both are read there, on screenshots.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, each of the 15 bets after its spin and on its bet record, Stake's verifier with its calculation for the first and the last bet, the ranges of every difficulty on Stake's calculation page, two precision tests | Passed: all 15 bets of the session reproduce, Stake's own calculation shows the same bytes, the same float and the same case as our code, and both precision tests show that all four bytes are used |
| 03-game-logic | The game as it opens in a private window and the pay table of every difficulty, scrolled through | Passed: the four tables with 52 rows are the tables in the code |
| 04-rtp-payouts | The pay tables, the exact chance of every case and the exact RTP of every difficulty over all 2³² floats | Passed: RTP 97.9998 % to 98.0000 % |
| 05-simulation | 10,000,000 simulated spins | Passed: one chi-squared test of the case against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 65 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/cases/02-rng/verify.mjs
node stake/audits/cases/04-rtp-payouts/rtp.mjs
node stake/audits/cases/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/cases/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgcases20261121gc1r`, set before the first bet. Server seed hash before play: `a49ff495…9b29`.
- 15 bets of 0.01 USDT, nonces 1 to 15: 4 on easy, 4 on medium, 4 on hard and 3 on expert. 5 bets paid more than the bet, 7 paid less and 3 paid nothing.
- The first two bets both won 23× on easy, the highest multiplier of that table with a chance of 1 %. Both follow from the seed: the floats are 0.99721462 and 0.99089534, and 23× starts at 0.99.
- Revealed server seed after the rotation: `814b43d1…1f28`. Its SHA-256 is the hash shown before play. The next hash shown before play, `aa92def5…568d`, became the active hash after the rotation.
- Every bet reproduces: the multiplier, the payout and the change of the balance for all 15. The winning case of every bet is on its screenshot and on its bet record.
- For the first and the last bet Stake's calculation page shows the same bytes, the same float and the same case as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The RTP is 98 %.** Each of the four tables returns exactly 98 % by its stated chances.
2. **Most spins pay less than the bet.** A multiplier above 1 comes up in 24 % of the spins on easy, 25 % on medium, 18 % on hard and 14.61 % on expert. On medium, hard and expert 30 %, 35 % and 35.39 % of the spins pay nothing.
3. **Stake computes Cases with the full precision it documents.** The documentation says four bytes make one random number. Two test inputs with server seed `fairgambling` and client seed `casestest` show it. At nonce 10768946 on easy the four bytes give 0.970000007, in the range of 10×, and the first three alone give 0.969999969, in the range of 3×. Stake's calculation page shows 10×. At nonce 8133913 on expert, in the narrow ranges at the top, the four bytes give 0.999992002, in the range of 3,500×, and three bytes give 0.999991953, in the range of 1,500×. The page shows 3,500×.
4. **Stake pays the multiplier of the case.** All 15 payouts of the session equal 0.01 times the multiplier our code computes.

## Notes

A bet record shows the loss in the payout field when the multiplier is below 1: a bet of 0.01 at 0.15× is listed with −0.0085. The balance moved by −0.0085, so the payout was 0.0015.

## Open

- Coverage of the tables. The session hit 10 of the 52 rows, the highest being 23× on easy. The highest multipliers of medium, hard and expert, up to 10,000×, were not hit. For them the precision test covers the ranges on Stake's calculation page, not in the live game.
