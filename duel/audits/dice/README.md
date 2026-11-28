# Duel Dice

Status: audited. The commitment, the random numbers, the payouts, the limits, the Zero Edge rakeback and the simulation are checked on one session of 15 bets.

## The Game

The player picks a direction and a win chance or a target. Roll Over wins when the roll is above the target, Roll Under when it is below. The roll runs from 0.00 to 100.00 in steps of 0.01, 10,001 rolls. The game takes a win chance from 0.02 % to 98 % and shows the multiplier with four decimals: 2.0002× at 49.95 %, up to 4,995.4995× at 0.02 %. The lowest stake is 0.01.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed read as hex bytes, message = "clientSeed:nonce")`
2. Read the digest in steps of 8 hex characters (32 bits) and take the first value below 4,294,959,453, the largest multiple of 10,001 that fits in 2³² − 1
3. `roll = (value mod 10,001) / 100`
4. A win pays `0.999 × 10,001 / winning rolls` times the stake, without rounding

The first bet after a rotation has nonce 0. Code: [dice.mjs](../../provably-fair/dice.mjs). Specification: [Duel's verifier code](../../docs/provably-fair-2026-11-24.md), "Calculation Code of the Verifier", section "Dice". Steps 1 to 3 are in that code. Step 4 follows from the balances the server sent and reproduces every win where they were recorded.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the SHA-256 of the revealed seed's bytes is the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the game after bets 6 and 15, the record and the Verify tab of each of the 15 bets, Duel's verifier for the first and the last bet and for the precision test | Passed: all 15 rolls reproduce, Duel's verifier shows the same rolls, and the precision test shows that a value above the limit is skipped. Two standard screenshots do not apply, because the verifier shows the result and its code on one screen |
| 03-game-logic | The lowest, the highest and an odd setting, a test of the limit, and the game as it opens in a private window | Passed |
| 04-rtp-payouts | Payout rule, limits, Zero Edge, exact RTP of all 19,598 settings | Passed: 99.9000 % for every setting before the rakeback, 100 % with it |
| 05-simulation | 10,000,000 simulated rolls | Passed: one chi-squared test of the 10,001 rolls, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-24 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of this repository:

- `node duel/audits/dice/02-rng/verify.mjs` checks every reference case: the commitment, each result and each payout
- `node duel/audits/dice/04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` in `04-rtp-payouts`
- `node duel/audits/dice/05-simulation/simulate.mjs [rounds]` (default 10,000,000 rolls) runs the simulation and writes `05-simulation/simulation.json`. With an argument it only prints the result

`node duel/audits/dice/run.mjs` runs all three in order and fails if one fails.

## The Session of 2026-11-24

- Client seed `fgdice20261124tlym`, set before the first bet. Server seed hash before play: `cb2abb3b…742b`.
- 15 bets of 0.01 USD, nonces 0 to 14, with win chances from 0.02 % to 98 % in both directions. 7 bets won, 8 lost.
- Revealed server seed after the rotation: `c344382d…bdba`. The SHA-256 of its 32 bytes is the hash shown before play. The next hash shown before play, `31887e28…af9d`, became the active hash after the rotation.
- Every roll reproduces, and win or loss matches every record.
- After every bet the server sends the balance in two parts, locked and free to cash out. A stake of 0.01 USD left the locked part as 0.0100120144 USDT. For the four wins where the balance before and after was recorded (bets 7, 10, 12, 15), the free part grew by exactly the stake times `0.999 × 10,001 / winning rolls`, to nine decimals.
- Duel's verifier shows the same roll as our code for the first bet, the last bet and the precision test.

## Findings

1. **Duel keeps its Zero Edge promise, as a rakeback.** The game's Zero Edge window says "the odds are truly fair" and "the house doesn't have any betting advantage on this game" up to 50,000 USD of wagers a day. The game itself pays 99.9 %: every setting returns exactly 0.999. Duel's own data lists Dice with "house_edge_percentage 0.1" under Zero Edge, and after the 15 bets of 0.01 the rakeback pool held 0.00015, exactly 0.1 % of the 0.15 wagered. Game and rakeback together return 100 %.
2. **The draws are exactly even.** Values that would favour some rolls are skipped, so each of the 10,001 rolls has the same chance. Stake, Shuffle and Gamdom leave a small bias here.
3. **The payout is not rounded.** The game shows the multiplier with four decimals and pays the full value: 0.01 at 98 % paid 1.0194897× the stake, where the game showed 1.0195.
4. **The commitment is the hash of the seed's bytes.** Duel's page says it sends "the hex-encoded SHA-256 hash of our server seed". It is the SHA-256 of the 32 bytes the hex string stands for, not of the string; the verifier code reads the seed the same way.
5. **The records show the multiplier with two decimals and the payout as "~ $0.02".** The exact amounts are only in the balance the server sends.

## Notes

- The default setting of the game, Roll Over 50.05, is shown as 2.0000×. The formula gives 2.0002× for its 4,995 winning rolls, the same as Roll Under 49.95 shows. Bets 1 and 2 were placed at the default; which multiplier they were paid was not recorded.
- The bet travels on a connection the page does not expose, so there is no server answer per bet. The result is read from the bet record, the payout from the balance.

## Open

- The multiplier paid at the default setting.
