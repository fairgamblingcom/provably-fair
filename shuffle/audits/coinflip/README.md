# Shuffle Coinflip

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 20 bets.

## The Game

The player calls the side a coin lands on. The game has three ways to play:

- **Classic:** one flip. A correct call pays 1.96 times the stake.
- **Classic with Continuous switched on:** after every correct call the player can cash out or call again. Every correct call doubles the multiplier: 1.96×, 3.92×, 7.84× and so on, up to 20 calls and 1,027,604.48×. A wrong call loses the stake.
- **Target:** the player picks 1 to 20 coins, a side and a minimum. All coins are flipped at once, and the bet wins when at least the minimum of them show the side. It pays 0.98 divided by the chance of that.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, one round of 32 bytes for every eight flips
2. One float per flip, each from four bytes: `float = b0/256 + b1/256² + b2/256³ + b3/256⁴`
3. `flip = floor(float × 2)`, 0 is heads and 1 is tails

The n-th flip of a bet is the same in every mode. The first bet after a rotation has nonce 1. Code: [coinflip.mjs](../../provably-fair/coinflip.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Coinflip". The byte and float steps are in "Implementation".

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 22 reference cases, the bet history, the game after every bet and after every correct call, the bet record of each of the 20 bets, Shuffle's verifier for the first and the last bet and for seed 123 | Passed: all 20 bets reproduce. Shuffle's server sends every flip with its answer, and all of them are the ones our code computes. Shuffle's verifier shows the same 20 flips. Three standard screenshots do not apply, the reasons are in `07-evidence/index.json` |
| 03-game-logic | Target mode at a bet amount of 0.1 for every number of coins and every minimum the game takes, 137 settings, and the description under the game | Passed: the multiplier and the chance the game states for all 137 settings follow from the rule, and every winning bet of the session paid what the rule gives. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | The payout rules, the 137 Target settings as the game states them, the chance, the multiplier and the RTP of every setting | Passed: RTP 98 % in every mode and at every setting |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of each of the 20 flips against one half, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 13 standard screenshots and 205 extras, all 2880×1620. Three do not apply |
| 09-history | Log of this audit | Started 2026-11-22 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/coinflip/02-rng/verify.mjs
node shuffle/audits/coinflip/04-rtp-payouts/rtp.mjs
node shuffle/audits/coinflip/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`, and checks what the game states in `04-rtp-payouts/` against the rule. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/coinflip/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-22

- Client seed `fgcoinflip20261122h22o`, set before the first bet. Server seed hash before play: `29ece6e7…c48a`.
- 20 bets of 0.01 USDT, nonces 1 to 20: 5 in Classic mode (3 won), 5 in Target mode with 1, 5, 7, 10 and 20 coins (3 won) and 10 in Classic mode with Continuous switched on. Of those 10, one was cashed out after one correct call at 1.96× and one after two at 3.92×. The other 8 ended on a wrong call, 6 of them on the first.
- Revealed server seed after the rotation: `3d4b6057…bfcf`. Its SHA-256 is the hash shown before play. The next hash shown before play, `3efd797e…ff7f`, became the active hash after the rotation.
- Every bet reproduces: the flips, win or loss, the multiplier and the payout.
- Shuffle's verifier shows the same 20 flips as our code for the first bet, the last bet and seed 123.
- The balance the game showed before and after every bet fits the payouts.

## Notes

- The precision test does not apply: a flip depends on the first byte of its float alone.
- With Continuous switched on, the bet is one bet with one nonce, however many calls are made. Call n is flip n of that nonce.
- The server's answer to the first flip of bet 11 is not on file. The bet record and the screenshot after the flip show it: tails, on a call of heads.
- The balance holds more than the eight decimals the game shows. It came into this session with a part beyond the eighth decimal from the session before, and bet 9 added to it. `02-rng/verify.mjs` checks that one starting value fits every balance shown.
- Shuffle's verifier shows 20 flips for a game, a client seed, a server seed and a nonce. It shows neither the bytes nor the floats, so the two standard screenshots of the calculation steps do not apply. The flips in the server's answer to every bet take their place.
- The answers of Shuffle's server can be read in the network tab of the browser's developer tools.
- The game writes a chance of 0.1 % or more with two decimals and a smaller one with two significant digits, for example 0.098 and 0.000095.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.
- Before the session the seed pair was rotated once more without a bet in between. The screenshot of the seeds before play was taken after that.

## Open

- A cash-out after more than two correct calls. The multipliers from 7.84× on rest on the rule and on the ladder in the description under the game.
- Auto mode. The server's answers have a field for it. It was not played.
