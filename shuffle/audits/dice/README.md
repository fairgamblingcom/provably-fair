# Shuffle Dice

Status: audited. The commitment, the random numbers, the payouts, the limits and the simulation are checked on one session of 15 bets.

## The Game

The player picks a target and a direction. Roll Under T wins when the roll is below T, Roll Over T wins when it is above T. The roll is a number from 0.00 to 100.00 in steps of 0.01, so there are 10,001 possible rolls. Shuffle states the win chance as T (under) or 100 − T (over) in percent and pays 99 divided by that chance, rounded to four decimals: 2× at a stated chance of 49.5 %, up to 9,900× at 0.01 %. The game takes chances from 0.01 % to 98 %.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. `float = b0/256 + b1/256² + b2/256³ + b3/256⁴` from the first four bytes of the digest
3. `roll = floor(float × 10001) / 100`

The first bet after a rotation has nonce 1. Code: [dice.mjs](../../provably-fair/dice.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Dice". The byte and float steps are in "Implementation".

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 22 reference cases, the bet history, the game after every bet, the bet record of each of the 15 bets, Shuffle's verifier for the first and the last bet, for seed 123 and for the precision test | Passed: all 15 rolls reproduce, the raw HMAC value Shuffle's server sends with every bet is the digest our code computes, Shuffle's verifier shows the same rolls, and the precision test shows that all four bytes are used. Two standard screenshots do not apply, because Shuffle's verifier shows no calculation steps |
| 03-game-logic | The lowest, the highest and an odd setting at a bet amount of 0.1, four tests of the limits, the description under the game | Passed: the multiplier of every bet of the session is 99 divided by the stated chance, rounded to four decimals. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | Payout rule, limits, exact RTP of all 19,600 settings over all 2³² inputs | Passed: RTP 98.9853 % to 98.9949 % |
| 05-simulation | 10,000,000 simulated rolls | Passed: one chi-squared test of all 10,001 rolls against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 14 standard screenshots and 52 extras, all 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-20 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/dice/02-rng/verify.mjs
node shuffle/audits/dice/04-rtp-payouts/rtp.mjs
node shuffle/audits/dice/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/dice/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-22

- Client seed `fgdice20261122n0w2`, set before the first bet. Server seed hash before play: `1a75b564…60d5`.
- 15 bets of 0.01 USDT, nonces 1 to 15, with stated chances from 0.01 % to 98 % in both directions. 8 bets won, 7 lost.
- Revealed server seed after the rotation: `6e87b9eb…cceb`. Its SHA-256 is the hash shown before play. The next hash shown before play, `375c7ef9…5d45`, became the active hash after the rotation.
- Every bet reproduces: the roll, win or loss, the multiplier and the payout of all 15.
- With every bet Shuffle's server sends the raw result of the HMAC, 64 hex characters. For all 15 bets it is the digest our code computes from the revealed seed, the client seed and the nonce.
- Shuffle's verifier shows the same roll as our code for the first bet, the last bet, seed 123 and the precision test.
- The account balance moved by the payout minus the stake after every bet.

## Notes

- Shuffle's verifier shows the result for a game, a client seed, a server seed and a nonce. It does not show the bytes or the float, so the two standard screenshots of the calculation steps do not apply. The raw HMAC value in the server's answer to every bet takes their place.
- The answer of Shuffle's server to a bet can be read in the network tab of the browser's developer tools.
- A bet record shows the loss in the payout field when the bet loses: a lost bet of 0.01 is listed with −0.01.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.
- Before the session the seed pair was rotated once more without a bet in between. The screenshot of the seeds before play was taken after that.

## Open

- No source states what happens when the roll equals the target, and no bet of the session rolled its target. This audit counts it as a loss. If it won, the RTP would be 99.0101 % at a stated chance of 49.5 %, 99.98 % at 1 % and 197.98 % at 0.01 %.
