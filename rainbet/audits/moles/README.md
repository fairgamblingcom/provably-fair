# Rainbet Moles

Status: audited. The commitment, every mole hole, the multipliers, the exact RTP of every number of moles up to 20 rounds and the simulation are checked on one session of 15 bets.

## The Game

Seven pipes. The player picks 1 to 6 moles and then one pipe per round. If a mole pops out of that pipe the round is won and the multiplier rises; if not, the bet is lost. The player can cash out after any round won. The game sets no limit on the rounds. It states an RTP of 96.00 % and a maximum payout of 1,000,000. Bets run from 0.10 to 10,000.

## How a Result Is Computed

1. Round r of a bet (r = 1, 2, 3 and so on) has its own stream of 32-bit numbers: `HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:r:moles:step")`.
2. The moles are placed with a partial Fisher-Yates shuffle of the holes 0 to 6: for i from 6 down to 7 − moles, an unbiased number j from 0 to i is drawn and holes i and j are swapped. The last positions hold the moles. Every round is drawn on its own.
3. After r rounds won with k moles the multiplier is `(7 / k)^(r − 1) × (7 × 0.96 / k)`, at most 1,000,000x, rounded down to two decimals.

The first bet on a seed pair has nonce 0. Code: [moles.mjs](../../provably-fair/moles.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "Moles", Current Logic. The multipliers are not in that code and the rules have no payout table; the rule above is the one in the game's own code, see `04-rtp-payouts/multiplier-rule.json`, and it is checked against every multiplier the server sent.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 19 reference cases, the bet history, each of the 15 bets after its round, the bet records of bets 6 to 15, Rainbet's verifier for the first and the last bet, for seed 123 and for a second test input | Passed: all 135 rounds the server revealed (nine per bet) hold the mole holes our code computes, in the same order, and Rainbet's verifier shows the same holes |
| 03-game-logic | The rules, the game in a private window, the pipes, the fewest and the most moles and a middle setting | Passed: every win, loss and multiplier of the session follows from the holes and the rule above |
| 04-rtp-payouts | The multiplier rule and the exact RTP of 1 to 6 moles for 1 to 20 rounds, with the multiplier cap and the maximum payout | Computed: the exact RTP of 1 to 6 moles for 1 to 20 rounds |
| 05-simulation | 1,000,000 simulated rounds with 3 moles | Passed: one chi-squared test of the 35 possible sets of mole holes, result in `simulation.json` |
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
node rainbet/audits/moles/02-rng/verify.mjs
node rainbet/audits/moles/04-rtp-payouts/rtp.mjs
node rainbet/audits/moles/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `rtp-by-config.csv` and `enumeration.json`. `05-simulation/simulate.mjs` simulates 1,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/moles/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fgmoles20261127fozh`, set by the rotation that ended the Hilo session. Server seed hash before play: `fd4267dc…f636`.
- 15 bets of 0.10, nonces 0 to 14, with 1 to 6 moles and one to three picks. Six rounds were cashed out (1.52x to 3.36x), nine were lost.
- Revealed server seed after the rotation: `1b3104e2…033d`. Its SHA-256 is the hash shown before play. The next hash shown before play, `87e7371d…43fc`, became the active hash after the rotation.
- At the end of every bet the server sends the mole holes of nine rounds, the picks and the multiplier after every round won. All of them are the values our code computes.

