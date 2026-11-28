# Stake Flip

Status: audited. The commitment, the random numbers, the multiplier rule, the exact RTP and the simulation are checked on one session of 22 bets.

## The Game

A coin is flipped up to 20 times in a round. Before every flip the player picks heads or tails. A correct pick doubles the multiplier, and the player can cash out after any correct pick. A wrong pick ends the round and pays nothing. All 20 flips of a round are fixed when the bet is placed.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per flip, 20 in total, so the bytes run into rounds 1 and 2.
3. A flip is tails if its float is 0.5 or less, otherwise heads.
4. After `n` correct picks the multiplier is `0.98 × 2ⁿ`.

The first bet after a rotation has nonce 1. Code: [flip.mjs](../../provably-fair/flip.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Flip". The documentation does not give the multiplier. The rule in step 4 is taken from the game.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 24 reference cases, the bet history, the game and the bet record of each of the 22 bets, the multiplier after every correct pick in four rounds, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: every flip of all 22 rounds reproduces, Stake's own calculation shows the same bytes, the same floats and the same flips as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window | Three standard screenshots do not apply, because the game has no settings before the bet. The multiplier steps are in 02-rng |
| 04-rtp-payouts | The multiplier rule and the exact chance and RTP of cashing out after 1 to 20 correct picks | Passed: RTP 97.999999 % to 98.000001 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the flips against their exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 13 standard screenshots and 76 extras, all 2880×1620. Three standard screenshots do not apply |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/flip/02-rng/verify.mjs
node stake/audits/flip/04-rtp-payouts/rtp.mjs
node stake/audits/flip/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/flip/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgflip20261121i4zy`, set before the first bet. Server seed hash before play: `5e7de125…6a28`.
- 22 bets of 0.01 USDT, nonces 1 to 22, with one to five planned picks per round. 3 rounds were cashed out, 2 after one correct pick and 1 after three. 19 rounds ended on a wrong pick. The first 15 bets followed the usual plan. Bets 16 to 22 were added to get every multiplier step up to the third on a screenshot.
- Revealed server seed after the rotation: `ac4f65c1…c5d3`. Its SHA-256 is the hash shown before play. The next hash shown before play, `a8729b7d…eb6c`, became the active hash after the rotation.
- Every round reproduces: all 34 flips that were played are the flips our code computes from the seed, at the same position in the round. The payout matches for all 22 bets.
- The game showed 1.96×, 3.92×, 7.84× and 15.68× after 1, 2, 3 and 4 correct picks. The first three steps are on screenshots, together with the total profit.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same flips as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The RTP is 98 % at every step.** The multiplier after `n` correct picks is `0.98 × 2ⁿ` and the chance of `n` correct picks is 1 in 2ⁿ. Cashing out early or late does not change the return. The house edge is 2 %, twice that of Dice, Mines or Wheel.
2. **Tails is likelier than heads by 2 in 4,294,967,296,** because exactly 0.5 counts as tails; the effect on the RTP is below 0.000001 percentage points.
3. **Stake computes Flip with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `fliptest` and nonce 209075, the first flip uses the bytes 128, 0, 0, 233. All four bytes give 0.500000054 and heads. The first three alone give exactly 0.5 and tails. Stake's calculation page shows heads.
4. **Stake pays the multiplier it shows.** The three cash-outs paid 0.0196, 0.0196 and 0.0784 on a bet of 0.01.

## Open

- Coverage of the multiplier steps. The session showed the steps up to 15.68× and paid 1.96× and 7.84×. The steps from 31.36× to 1,027,604.48× follow from the same rule but were not reached. Stake's public bet feed can show whether high multipliers of other players fit the rule.
- The float that is exactly 0.5. The rule says it is tails. No seed that produces it is known, so this single case rests on the rule as Stake states it.
