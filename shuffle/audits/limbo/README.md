# Shuffle Limbo

Status: audited. The commitment, the random numbers, the payouts, the limits and the simulation are checked on one session of 15 bets. Shuffle has since changed the formula: on 2026-11-26 the game and the verifier computed Limbo with a formula that returns 99 % at every target within 0.03 percentage points, see "The Recheck of 2026-11-26".

## The Game

The player picks a target multiplier from 1.01 to 1,000,000 and bets. The round produces one result. If the result is at least the target, the bet pays the stake times the target. Otherwise the stake is lost. The game states the chance of every target as 99 divided by the target: 49.5 % at 2×, 0.99 % at 100×.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. `float = b0/256 + b1/256² + b2/256³ + b3/256⁴` from the first four bytes of the digest
3. `raw = 0.99 × 2²⁴ / (2²⁴ × float + 1)`
4. `result = raw` cut off after two decimals

This is the formula of the documentation and of the session of 2026-11-22. Since 2026-11-26 at the latest the game uses `raw = 0.99 × 2³² / (k + 1)`, with k the first four bytes as one 32-bit number, and shows the result no lower than 1.00 and no higher than 1,000,000. The documentation still shows the old formula.

The first bet after a rotation has nonce 1. Code: [limbo.mjs](../../provably-fair/limbo.mjs), `result` for the formula of 2026-11-22 and `resultSince20261126` for the new one. Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Limbo". The byte and float steps are in "Implementation".

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 20 reference cases, the bet history, the game after every bet, the bet record of each of the 15 bets, Shuffle's verifier for the first and the last bet, for seed 123, for the precision test, for a result below 1 and for a result just below 1,000,000 | Passed: all 15 results reproduce, the raw HMAC value Shuffle's server sends with every bet is the digest our code computes, the result it sends with 20 decimals agrees with the formula to 18 decimals, and Shuffle's verifier shows the same results. Two standard screenshots do not apply, because Shuffle's verifier shows no calculation steps |
| 03-game-logic | The lowest, the highest and an odd target at a bet amount of 0.1, three tests of the limits, the description under the game | Passed: the four winning bets of the session paid the stake times the target, and the chance the game showed for each of the 15 targets is 99 divided by the target. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | Payout rule, limits, exact RTP of all 99,999,900 targets over all 2³² inputs | Computed: on 2026-11-22 the RTP was 99.0000 % at 1.01× and fell to 93.06 % at 1,000,000×, with the lowest, 93.0409 %, at 999,769.02×. With the formula of 2026-11-26 it is 98.98 % to 99.00 % at every target |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the results against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 14 standard screenshots and 63 extras, all 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-22 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/limbo/02-rng/verify.mjs
node shuffle/audits/limbo/04-rtp-payouts/rtp.mjs
node shuffle/audits/limbo/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`, and the recheck of 2026-11-26 from `02-rng/recheck-2026-11-26.json`. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP of the formula of 2026-11-22, writes `enumeration.json` and `rtp-by-config.csv` next to it, and prints the RTP of the formula since 2026-11-26.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/limbo/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-22

- Client seed `fglimbo20261122onxd`, set before the first bet. Server seed hash before play: `5ead5840…d31f`.
- 15 bets of 0.01 USDT, nonces 1 to 15, with targets of 1.01, 1.02, 1.1, 1.25, 1.5, 2, 3.33, 4, 5, 10, 25, 50, 100, 1,000 and 1,000,000. 4 bets won (targets 1.01, 1.02, 1.1 and 1.25), 11 lost.
- Revealed server seed after the rotation: `31cddc90…1e9d`. Its SHA-256 is the hash shown before play. The next hash shown before play, `ded57ed8…e7b8`, became the active hash after the rotation.
- Every bet reproduces: the result, win or loss, the multiplier and the payout of all 15.
- With every bet Shuffle's server sends the raw result of the HMAC and the result with 20 decimals. For all 15 bets the HMAC value is the digest our code computes, and the result agrees with the formula to 18 decimals. Without the `+ 1` of step 3 the results would differ from the seventh decimal on.
- Shuffle's verifier shows the same result as our code for the first bet, the last bet, seed 123 and the precision test.
- The account balance moved by the payout minus the stake after every bet.

## The Recheck of 2026-11-26

- Shuffle's verifier gives other results than on 2026-11-22 for the same inputs: 1,000,000.00× instead of 983,580.29× for nonce 69109824, 1.00× instead of 0.99× for nonce 42, and 54.33× instead of 54.32× for nonce 445, all with server seed `fairgambling` and client seed `limbotest` (`02-rng/06f` to `06h`).
- 14 inputs of the verifier, among them five that separate the possible formulas, fit exactly one: `raw = 0.99 × 2³² / (k + 1)`, cut off after two decimals and shown between 1.00 and 1,000,000. Nonce 2581 gives 25,030.71× (`02-rng/06i`); `0.99 / float` would give 25,030.86× and the old formula 24,993.19×.
- Five bets with a stake of 0 at targets of 2, 1.01, 10, 100 and 1,000,000 show that the game itself computes the same: the result the server sends with 20 decimals is `0.99 × 2³² / (k + 1)` for the HMAC value it sends, to the last decimal, which Shuffle rounds. The old formula differs from the sixth decimal on. The balance did not change.
- The `+ 1` now takes one of the 2³² inputs away from every target instead of 256. The exact RTP is 99.0000 % at 1.01× and at 1,000×, 98.9996 % at 1,000,000× and at least 98.9767 % at every target. The data is in `02-rng/recheck-2026-11-26.json`.
- Shuffle's help article "Provably Fair - Game Events" still shows the old formula. It says "Updated this week"; the only change in its text since 2026-11-22 is in the section on Stonks.

## Before 2026-11-26

1. **Until the change, the RTP was not the same at every target. It fell from 99.00 % at 1.01× to 93.06 % at 1,000,000×, and to 93.0409 % at 999,769.02×, the lowest of all targets. Fixed by 2026-11-26.** The description under the game says "Limbo has a 99% RTP, and that figure is the same at every target", and the game states a chance of 99 divided by the target. The formula adds 1 to the denominator, which takes the same small share of floats, 256 of the 2³², away from every target. At low targets that is nothing: the RTP is 98.99999 % at 2×. At high targets it is most of the house edge and more: 98.994 % at 1,000×, 98.94 % at 10,000×, 98.41 % at 100,000×, 96.03 % at 500,000× and 93.06 % at 1,000,000×. The RTP is below 98.9 % from a target of 16,778× on, below 98 % from 167,779× and below 95 % from 671,195×. At 1,000,000× the game states a chance of 0.000099 %. The exact chance is 3,997 of the 2³² floats, which is 0.000093 %.
2. **Shuffle's own verifier showed the effect on 2026-11-22.** For server seed `fairgambling`, client seed `limbotest` and nonce 69109824 the float is 0.00000094692. The chance the game states for 1,000,000× covers every float below 0.00000099, so by that chance this round reaches 1,000,000×. Shuffle's verifier shows 983,580.29× (`02-rng/06d-verifier-high-result.png`). A bet on 1,000,000× lost this round. On 2026-11-26 the verifier shows 1,000,000.00× for it.
3. **On 2026-11-22 one round in a hundred had a result below 1.** Since the change the game shows 1.00 for these rounds. For every float above 0.99 the formula gives 0.99, and for the last 255 floats 0.98. Shuffle's verifier shows 0.99× for server seed `fairgambling`, client seed `limbotest` and nonce 42. No target can win such a round, which is how the house edge works at low targets.

## Notes

- The highest result the formula of 2026-11-22 can give is 16,609,443.84×, for a float of 0. The highest target the game takes is 1,000,000×. Since the change the result is shown no higher than 1,000,000.
- At a target of 1,000,000 the game takes a bet of at most 0.2 USDT, which is a payout of 200,000 USDT.
- Shuffle's verifier shows the result for a game, a client seed, a server seed and a nonce. It does not show the bytes or the float, so the two standard screenshots of the calculation steps do not apply. The raw HMAC value and the result with 20 decimals in the server's answer to every bet take their place.
- The answer of Shuffle's server to a bet can be read in the network tab of the browser's developer tools.
- The result Shuffle sends with 20 decimals differs from the exact fraction of the formula in the last two decimals, by rounding inside Shuffle's calculation. The difference is far too small to change a result.
- A bet record shows the loss in the payout field when the bet loses: a lost bet of 0.01 is listed with −0.01.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.
- Before the session the seed pair was rotated once more without a bet in between. The screenshot of the seeds before play was taken after that.

## Open

- No source states what happens when the result equals the target, and no bet of the session had a result equal to its target. This audit counts it as a win, because the stated chance of 98.0198 % at 1.01× fits only then. If it lost, the RTP would be 98.03 % at 1.01× and 98.51 % at 2×. The column `rtpIfEqualLoses` in `04-rtp-payouts/rtp-by-config.csv` has the figures.
