# Gamdom Dice

Status: audited. The commitment, the random numbers, the payouts, the limits and the simulation are checked on one session of 15 bets.

## The Game

The player picks a direction and a win chance or a target. Roll Over wins when the roll is above the target, Roll Under when it is below. The roll runs from 0 to 99.9999999, and the game shows it cut to two decimals. The game takes a win chance from 0.02 % to 98 % (Roll Under) or 98.01 % (Roll Over) and shows a multiplier of 0.99 divided by the chance: 2.00× at 49.50 %, up to 4,950× at 0.02 %.

## How a Result Is Computed

1. `hex = HMAC-SHA512(key = serverSeed, message = "clientSeed-nonce")`, 128 hex characters
2. Read the hex in steps of 10 characters (40 bits) and take the first value up to 1,000,000,000,000
3. `rollResult = value mod 1,000,000,000`, shown as `rollResult / 10⁷`
4. The bet is sent as `rollType` (OVER or UNDER) and `rollOver` on the same scale. OVER wins when `rollResult > rollOver`, UNDER when `rollResult < rollOver`.
5. `payout = floor(stake × (1 / chance) × 0.99)` in units of 0.000001, where `chance` is the number of winning values divided by 10⁹, computed in double precision

The first bet after a rotation has nonce 1. Code: [dice.mjs](../../provably-fair/dice.mjs). Specification: [Gamdom's sample code](../../docs/provably-fair-2026-11-24.md), "Sample Code", section "Dice". Steps 1 to 3 are in that code. Steps 4 and 5 are not; they follow from the server's answers and reproduce every bet of the session.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the game after bets 1, 6 and 15, the bet record of each of the 15 bets, Gamdom's verifier for the first and the last bet and for the precision test | Passed: all 15 rolls reproduce to the last digit of `rollResult`, Gamdom's verifier shows the same rolls, and the precision test shows that a first value above 10¹² is skipped. Two standard screenshots do not apply, because the verifier shows no calculation steps |
| 03-game-logic | The lowest, the highest and an odd setting, the Zero Edge window, the description under the game | Passed: the multiplier and the payout of every bet of the session follow the rule above. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | Payout rule, limits, exact RTP of all 19,599 settings | Passed: RTP 99.0000 % for every setting, before the Zero Edge rakeback |
| 05-simulation | 10,000,000 simulated rolls | Passed: one chi-squared test of the rolls in 10,000 bins against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-24 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the repository root, with Node 20 or newer and no packages to install. Each step is its own script:

```
node gamdom/audits/dice/02-rng/verify.mjs
node gamdom/audits/dice/04-rtp-payouts/rtp.mjs
node gamdom/audits/dice/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the seed commitment and reproduces every bet of the session. It exits with 1 on any failure.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes the files in `04-rtp-payouts/`.
- `05-simulation/simulate.mjs` simulates rounds with real HMAC results and fresh random server seeds and writes `05-simulation/simulation.json` and the charts, 10,000,000 rounds by default. With a number given as an argument it only prints the result.

`node gamdom/audits/dice/run.mjs` runs all three in order. The seed pair of this audit is also in [seeds.csv](seeds.csv).

## The Session of 2026-11-24

- Client seed `fgdice20261124j3k5`, set before the first bet. Server seed hash before play: `d270209e…69dd`.
- 15 bets of 0.01 USDT, nonces 1 to 15, with win chances from 0.02 % to 98 % in both directions. 5 bets won, 10 lost.
- Revealed server seed after the rotation: `3665be93…eaa1`. Its SHA-256 is the hash shown before play. The next hash shown before play, `e7a15469…bc3e`, became the active hash after the rotation.
- Every bet reproduces: `rollResult` to all nine digits, win or loss, and the payout in units of 0.000001.
- With every bet Gamdom's server sends the roll as `rollResult`, the nonce, `rollOver` and the payout as `winInUnit`. After every bet it sends the balance in units of 0.000001. After bets 4 to 15 it had moved by exactly the payout minus the stake.
- Gamdom's verifier shows the same roll as our code for the first bet, the last bet and the precision test.

## Findings

1. **The bet history and the bet record show a wrong multiplier on some wins.** Bet 3 paid 1.3199×, the history and the badge on the bet record show x1.33. Bet 7 paid 1.0102× and is shown as x1.00, bet 10 paid 1.10× and is shown as x1.13. Each shown value is the payout in Gamdom's internal coins divided by the stake in coins, both rounded: 20 / 15, 15 / 15 and 17 / 15 (`02-rng/01-history.png`, `02-rng/01c-bet-03-record.png`). The payout itself is right.
2. **The payout is cut, and double precision can cost one unit.** At a chance of 75 % the multiplier is 1.32. Gamdom computes it as `(1 / 0.75) × 0.99`, which is 1.3199999999999998 in double precision, and bet 3 paid 0.013199 instead of 0.0132. The loss is at most 0.000001 per bet.
3. **The mapping from values to rolls is almost even.** The value up to 10¹² is taken modulo 10⁹, so roll 0 comes from 1,001 of the 10¹² + 1 accepted values and every other roll from 1,000. No setting gains or loses more than 0.0000005 % of RTP by it.
4. **Gamdom's verifier is the sample code of 2023.** The Verify button of the game opens a CodeSandbox titled "Gamdom Dice Hash Checker", a fork last changed on 2023-12-12. It takes the client seed, the server seed and the nonce and shows the roll. It does not show the payout.
5. **The code comment says the roll runs from 0 to 100 inclusive.** The code returns 0 to 99.9999999.
6. **The description contradicts itself on the highest bet.** Its table says "Max Bet $50,000", its introduction "the $100,000 ceiling covers high-stakes play". It also says the slider moves "between 1.99 and 97.99", while the game takes targets from 1.99 to 99.98.

## Notes

- The Fairness tab calls the results "normally distributed". The code draws them uniformly, and the games turn them into other distributions; none is normal.
- Gamdom presents its originals as zero edge: the game pays 99 %, and Gamdom states the remaining 1 % is returned through rakeback and bonuses. This audit measures against 99 %. The game pays 0.99 divided by the chance, which is 99 % for every setting, and after bets 4 to 15 the balance moved by exactly the payout minus the stake. The description under the game states "100% (up to $5,000 in wagers)" and 99 % after (`03-game-logic/04b-description.png`), and the Zero Edge window says "Play at 0% house edge" up to 5,000 USD of wagers a day (`03-game-logic/01a-zero-edge.png`). Gamdom's blog post says the 100 % comes as "instant rakeback on your first $5k wagered daily".
- A chance typed into the game becomes `rollOver = chance × 10⁷` (Roll Under) or `10⁹ − 1 − chance × 10⁷` (Roll Over). The default setting of the game, Roll Over 50.50, is sent as `rollOver = 505,000,000` and wins on one value fewer than a typed chance of 49.50 % (bet 1 and bet 4). The multiplier shown is 2.00 for both.
- The header shows the balance in USD with two decimals. The exact balance in USDT comes from the server after every bet. The balances before bet 3 were not recorded.
- The sample code checks the end of the hex after every step and stops after the eleventh 40-bit value. The chance that eleven values in a row lie above 10¹² is about 3 in 10¹².
- The bet record cuts the server seed off in its field. The whole seed is the value of the field and is what the reference cases hold.
