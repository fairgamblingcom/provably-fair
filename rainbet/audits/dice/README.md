# Rainbet Dice

Status: audited. The commitment, the random numbers, the payouts, the limits, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

The roll is a number from 0.00 to 99.99. The player picks Roll Over or Roll Under, a target and a bet. Roll Over wins when the roll is at least the target, Roll Under when the roll is below the target. The game shows the win chance and a multiplier of 99 divided by the win chance in percent. The win chance runs from 0.01 % to 98.00 %, the bet from 0.10 to 12,500. The game states an RTP of 99.00 %.

## How a Result Is Computed

1. A stream of 32-bit numbers: `HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:dice:step")`, each digest cut into eight numbers, step 0, 1, 2 and so on.
2. Every number from 4,294,960,000 on is skipped, so that each of the 10,000 results is equally likely. The first number that is kept gives `value = number mod 10,000`.
3. `roll = value / 100`

The first bet on a seed pair has nonce 0. Code: [dice.mjs](../../provably-fair/dice.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "Dice", Current Logic, in use since 2026-03-27.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, each of the 15 bets after its round, the bet records of bets 6 to 15, Rainbet's verifier for the first and the last bet, for seed 123 and for the precision test | Passed: all 15 rolls reproduce and are the values the server sent, and Rainbet's verifier shows the same rolls. Rainbet's verifier shows the result and its code, not the single steps |
| 03-game-logic | The rules of the game, the game in a private window, the lowest and the highest win chance and an odd one | Passed: the win chance runs from 0.01 % to 98.00 %, and the multiplier the game showed for each of the 15 bets is 99 divided by the chance, rounded to four decimals |
| 04-rtp-payouts | The payout rule, the limits and the exact RTP of all 9,800 win chances | Computed: the exact RTP of all 9,800 win chances |
| 05-simulation | 10,000,000 simulated rolls | Passed: one chi-squared test of the rolls in 100 equal ranges, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 38 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node.js and no packages:

```
node rainbet/audits/dice/02-rng/verify.mjs
node rainbet/audits/dice/04-rtp-payouts/rtp.mjs
node rainbet/audits/dice/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `rtp-by-config.csv` and `enumeration.json`. `05-simulation/simulate.mjs` simulates 10,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/dice/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fgdice20261127itcz`, set before the first bet. Server seed hash before play: `745478dd…f5c4`.
- 15 bets of 0.10, nonces 0 to 14, alternating Roll Over and Roll Under, at win chances from 0.50 % to 98 %. 5 bets won and 10 lost.
- Revealed server seed after the rotation: `6ab26c8f…1583`. Its SHA-256 is the hash shown before play. The next hash shown before play, `d444af99…dd5c`, became the active hash after the rotation.
- With every bet the server sends the roll as a whole number from 0 to 9,999 and the payout. All 15 rolls are the values our code computes, and every win and loss follows the rules.
- Rainbet's verifier shows the same roll as our code for the first and the last bet, for seed 123 and for the precision test.
- The account balance moved by the payout minus the bet after every bet. The game shows the balance with two decimals.
- One more bet of 0.20 at a chance of 80 % was placed on the next seed pair, to tell apart the two possible payout rules listed under Open. It lost, so it does not tell them apart. Its bet record had already dropped out of the list of the last 10 bets when its seed pair was revealed, so it is not part of the reference cases.

## Open

- Which payout rule applies: the payout cut off after four decimals, or the multiplier after three. A winning bet at another bet size, for example 0.20 at 1.2375×, settles it: 0.2475 for the first rule, 0.2474 for the second.
