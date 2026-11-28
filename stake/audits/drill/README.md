# Stake Drill

Status: audited. The commitment, the random numbers, the multiplier formula, the exact RTP and the simulation are checked on one session of 20 bets.

## The Game

Three drills run in every round, and each reaches its own multiplier. Before the round the player picks one drill and a target multiplier from 1.01× to 2,000,000×. The bet wins when the picked drill reaches the target, and it then pays the bet amount times the target. The other two drills do not count. Stake states the win chance as 98 divided by the target, in percent.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per drill, three in total, from left to right.
3. `multiplier = float < 0.02 ? 1 : min(0.98 / (1 − float), 2,000,000)`
4. The game shows the multiplier cut to two decimals. The bet wins when the multiplier of the picked drill is at least the target.

The first bet after a rotation has nonce 1. Code: [drill.mjs](../../provably-fair/drill.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Drill".

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 23 reference cases, the bet history, each of the 20 bets after its round and on its bet record, Stake's verifier with its calculation for the first and the last bet, two precision tests | Passed: all 60 drill multipliers of the 20 bets reproduce, Stake's own calculation shows the same bytes, the same floats and the same multipliers as our code, and both precision tests show that all four bytes are used |
| 03-game-logic | The game as it opens in a private window, at target 1.01×, at 2,000,000× and at 3.33×, and both limits being enforced | Passed: the target runs from 1.01× to 2,000,000×, the stated win chance from 97.0297 % to 0.000049 % |
| 04-rtp-payouts | The formula, the payout rule and the exact RTP of every target from 1.01× to 2,000,000× over all 2³² floats | Passed: RTP 97.9534 % to 98.0000 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the multiplier of each drill, sorted into nine ranges, against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 66 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/drill/02-rng/verify.mjs
node stake/audits/drill/04-rtp-payouts/rtp.mjs
node stake/audits/drill/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/drill/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgdrill2026112155h8`, set before the first bet. Server seed hash before play: `b09089d6…6a84`.
- 20 bets of 0.01 USDT, nonces 1 to 20, at five targets: 1.50× (5 bets), 2.00× (3), 3.33× (6), 10.00× (3) and 1.01× (3), spread over all three drills. 7 bets won and 13 lost. The first 15 bets followed the plan. They won only at 1.01×, so bets 16 to 20 were added until a bet had won at 1.50× and at 3.33×.
- Revealed server seed after the rotation: `b899b103…e43e`. Its SHA-256 is the hash shown before play. The next hash shown before play, `1ee6ad2d…35c4`, became the active hash after the rotation.
- Every bet reproduces: the multipliers of all three drills, win or loss, the win chance the game stated and the payout for all 20. The three multipliers of every bet are on its screenshot and on its bet record.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same multipliers as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The RTP is 98 %.** The chance that a drill reaches a target is 0.98 divided by the target, so every target returns 98 % of the stake. The house edge is 2 %.
2. **A win pays the target, not what the drill reached.** In bet 20 the picked drill reached 44.74× with a target of 3.33×, and the bet paid 0.0333 on 0.01.
3. **The multiplier is cut to two decimals, not rounded.** For server seed 123, client seed 123 and nonce 1 the first drill reaches 1.8360× and Stake shows 1.83×. All 60 multipliers of the session match the formula cut this way.
4. **A drill shows 1.00× in 2.97 % of the rounds.** A float below 0.02 stops the drill at once. A float from 0.02 to just under 0.0297 gives a multiplier below 1.01×, which is also shown as 1.00×. The lowest target is 1.01×, so a bet on such a drill always loses.
5. **The three drills are independent and equal.** Each uses its own float and the same formula, so the pick does not change the chance.
6. **Stake computes Drill with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `drilltest` and nonce 84751, the four bytes take the first drill to 109,482.84× and the first three alone would take it to 108,885.24×. Stake's calculation page shows 109,482×. In the normal range, at nonce 15444, the four bytes give 4.95× and three bytes would give 4.94×. The page shows 4.95×.

## Open

- A real bet with a high multiplier. The highest multiplier a drill reached in the session is 44.74×, and the highest target paid is 3.33×. The precision test covers the formula above 100,000× on Stake's calculation page, not in the live game.
