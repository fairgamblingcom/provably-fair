# Gamdom Pocket Dice

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 16 bets.

## The Game

Two dice are rolled. The player bets that their total lands under or over a target from 2 to 12. The game shows a multiplier for every target and side. The lowest stake is 0.01.

## How a Result Is Computed

1. `hex = HMAC-SHA512(key = serverSeed, message = "clientSeed-nonce")`, 128 hex characters
2. Each die takes 4 hex characters (16 bits): `die = floor(value / 65536 × 6) + 1`. The first die takes characters 1 to 4, the second 5 to 8.
3. Under T wins on a total below T, over T on a total above T. A total equal to T loses.
4. `multiplier = 0.99 × 36 / (winning totals on fair dice)`, rounded to four decimals
5. The payout goes through Gamdom's coins, 1,500 to the US dollar: `floor(stake in coins × multiplier)` coins, converted back to units of 0.000001 and rounded.

The first bet after a rotation has nonce 1. Code: [pocket-dice.mjs](../../provably-fair/pocket-dice.mjs). Specification: [Gamdom's sample code](../../docs/provably-fair-2026-11-24.md), "Sample Code", section "Pocket Dice". Steps 1 and 2 are in that code. Steps 3 to 5 follow from the server's answers and reproduce every bet of the session.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 19 reference cases, the bet history, the game after bets 1 and 15, the bet record of each of the 16 bets, Gamdom's verifier for the first and the last bet and for a third input | Passed: all 16 rolls reproduce, Gamdom's verifier shows the same dice and the same 30 risk rolls. Two standard screenshots do not apply, because the verifier shows no calculation steps |
| 03-game-logic | The game as it opens in a private window | The three standard screenshots of settings do not apply: all 20 settings are listed in 04-rtp-payouts, and the bets of the session cover 11 of them. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | Payout rule, limits, exact RTP of all 20 settings | Passed: 98.99 % to 99.01 % |
| 05-simulation | 10,000,000 simulated rolls | Passed: one chi-squared test of the 36 pairs against the exact 16-bit counts, result in `simulation.json` |
| 06-production | One winning bet record, and the losing record of the bet that rolled its target | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-24 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the repository root, with Node 20 or newer and no packages to install. Each step is its own script:

```
node gamdom/audits/pocket-dice/02-rng/verify.mjs
node gamdom/audits/pocket-dice/04-rtp-payouts/rtp.mjs
node gamdom/audits/pocket-dice/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the seed commitment and reproduces every bet of the session. It exits with 1 on any failure.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes the files in `04-rtp-payouts/`.
- `05-simulation/simulate.mjs` simulates rounds with real HMAC results and fresh random server seeds and writes `05-simulation/simulation.json` and the charts, 10,000,000 rounds by default. With a number given as an argument it only prints the result.

`node gamdom/audits/pocket-dice/run.mjs` runs all three in order. The seed pair of this audit is also in [seeds.csv](seeds.csv).

## The Session of 2026-11-24

- Client seed `fgpocketdice20261124m40m`, set before the first bet. Server seed hash before play: `3c35508d…dc9c`.
- 16 bets of 0.01 USDT, nonces 1 to 16, under and over targets from 2 to 11, most of them near 7. 3 bets won, 13 lost; bet 5 rolled its target.
- Revealed server seed after the rotation: `3da6c222…9ec8`. Its SHA-256 is the hash shown before play. The next hash shown before play, `98d1640e…339e`, became the active hash after the rotation.
- Every bet reproduces: both dice, win or loss, the multiplier, the payout in coins and in units and the wallet after the bet, which the server sends with its answer.
- Gamdom's verifier shows the same dice as our code for the first bet, the last bet and a third input. The third input is the revealed server seed of the session with client seed `fairgambling` and nonce 1 (`02-rng/06-precision-test.png`); it also shows the same 30 risk rolls.

## Findings

1. **A total equal to the target loses, although the description says the stake is returned.** The description under the game says "Land exactly on your number, and the round is void, and your stake is returned". Bet 5 was under 8, the dice showed 5 and 3, and the bet paid nothing; its record shows "Bet on 8, Roll 8" and a payout of 0.00 (`06-production/02-bet-loss.png`). With the multipliers the game pays, a void on a tie would put the RTP above 100 %: under 3 pays 35.64×, which is 0.99 × 36 and counts a total of 3 as a loss.
2. **The Risk Mode the description promises did not appear.** The description says it "can optionally be activated after any winning round": pick 3 of 6 faces of a die to double the win. After the wins of bets 13, 14 and 16 the game offered nothing of the kind. The sample code and the verifier still compute 30 risk rolls for every bet.
3. **The dice come from 16-bit numbers.** 65,536 values do not split evenly over 6 faces: faces 1, 2, 4 and 5 come from 10,923 values, faces 3 and 6 from 10,922. Stake and Shuffle use 32 bits.

## Notes

- Gamdom presents its originals as zero edge: the game pays 99 %, and Gamdom states the remaining 1 % is returned through rakeback and bonuses. This audit measures against 99 %. The game pays 0.99 times the fair multiplier, 98.99 % to 99.01 %. Payouts are settled in whole coins (1,500 coins to the US dollar). The description's table says "RTP 100%" and its text "100% RTP for the first $5,000 in wagers (99% thereafter)".

## Open

- Whether the Risk Mode exists in another mode of the game.
