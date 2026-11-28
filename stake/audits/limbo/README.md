# Stake Limbo

Status: audited. The commitment, the random numbers, the payouts, the limits, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

The player picks a target multiplier from 1.01 to 1,000,000 and bets. The round produces one result. If the result is at least the target, the bet pays the bet amount times the target. Otherwise the bet is lost. The game states the win chance of every target as 99 divided by the target: 49.5 % at 2×, 0.99 % at 100×.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. `k` = the first four bytes of the digest as one number from 0 to 4,294,967,295, the same as `float × 2³²`
3. `raw = 2³² / (k + 1) × (1 − 0.01)`
4. The result is `raw` cut off after two decimals, and at least 1.00

The first bet after a rotation has nonce 1. Code: [limbo.mjs](../../provably-fair/limbo.mjs). Steps 2 and 3 are the steps Stake's calculation page writes out under "Bytes to Number" and "Raw to Edged". [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Limbo".

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 22 reference cases, the bet history, each of the 15 bets after its round and on its bet record, Stake's calculation page for the first and the last bet, for seed 123 and for the precision test | Passed: all 15 results reproduce to the last digit of the full value the server sends, and Stake's calculation page shows the same bytes, the same number k and the same result as our code |
| 03-game-logic | The game as it opens in a private window, at target 1.01×, at 1,000,000× and at 3.33×, and both limits being enforced | Passed: the target runs from 1.01× to 1,000,000×, the stated win chance from 98.0198 % to 0.000099 % |
| 04-rtp-payouts | The formula, the payout rule and the exact RTP of every target from 1.01× to 1,000,000× over all 2³² inputs | Passed: RTP 98.9767 % to 99.0000 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the results, sorted into ten ranges, against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 49 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/limbo/02-rng/verify.mjs
node stake/audits/limbo/04-rtp-payouts/rtp.mjs
node stake/audits/limbo/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/limbo/run.mjs` runs them in order.

## The Session of 2026-11-27

- Client seed `fglimbo202611271vip`, set before the first bet. Server seed hash before play: `2f3a3dd2…8bd8`.
- 15 bets of 0.01 USDT, nonces 1 to 15, at targets of 2, 1.01, 1.02, 1.10, 1.25, 1.50, 3.33, 4, 5, 10, 25, 50, 100, 1,000 and 1,000,000. 6 bets won (targets 2, 1.01, 1.02, 1.10, 1.25 and 4), 9 lost.
- Revealed server seed after the rotation: `e71a2ea2…b17e`. Its SHA-256 is the hash shown before play. The next hash shown before play, `45cffedb…d8cc`, became the active hash after the rotation.
- With every bet Stake's server sends the result with full precision. For all 15 bets it is exactly the value our code computes, to the last digit, and the result the game showed is that value cut off after two decimals.
- Every bet reproduces: win or loss, the win chance the game stated and the payout for all 15. The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.
- For the first and the last bet Stake's calculation page shows the same bytes, the same number k and the same result as our code.
- Five more bets with a stake of 0 on 2026-11-26, on an earlier seed pair that the rotation revealed, reproduce in the same way. They are reference cases without screenshots.

## Findings

1. **Stake computes Limbo with all four bytes.** For server seed `fairgambling`, client seed `limbotest` and nonce 105972125 the game gives 1,021,873.97, and the first three bytes alone would give 977,026.10. Stake's calculation page shows 1,021,873.97 (`02-rng/06-precision-test.png`).
2. **A win pays the target, not the result.** In bet 1 the result was 8.19× at a target of 2×, and the bet paid 0.02 on 0.01.
3. **About 1 round in 100 shows 1.00×.** For every k from 0.99 × 2³² on, the raw result is below 1 and the game shows 1.00. With the lowest target at 1.01×, such a round loses every bet. Together with the results from 1.00 to just under 1.01, 1.98 % of all rounds lose every bet.

## Notes

- The game's answer to every bet carries a field `algorithmVersion` with the value 1.
- The game offers an "Extra Bet". It was off for every bet of the session and is not part of this audit.
- At a target of 1.00 the game shows "Minimum is 1.01" and locks the Bet button; at 1,000,000.01 it shows "Maximum is 1000000" (`03-game-logic/03a-limit-test-1.png` and `03a-limit-test-2.png`).
- The bet record shows a whole-number target without decimals ("2" for 2.00) and the result cut off after two decimals.

## Open

- No source states what happens when the result equals the target, and no bet of the session had a result equal to its target. This audit counts it as a win, because the stated chance of 99 divided by the target fits only then.
