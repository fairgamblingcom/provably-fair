# Rainbet Chicken Cross

Status: audited. The commitment, every lane, the multipliers, the exact RTP of all 81 plans and the simulation are checked on one session of 15 bets.

## The Game

A chicken crosses a road lane by lane. The player picks a risk level and presses Cross for each lane, or marks several lanes ahead, and can cash out after any lane. Easy has 24 lanes, Medium 22, Hard 20 and Expert 15; each lane pays a higher multiplier, from 1.00x on the first lane of Easy up to 3,138,009.60x on the last lane of Expert. The game states an RTP of 96.00 % and a maximum payout of 1,000,000. Bets run from 0.10 to 10,000.

## How a Result Is Computed

1. One 32-bit number v per bet: the first number of `HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:chicken-cross:0")`.
2. The hidden multiplier is `2^32 / (v + 1) × 0.96`, computed with decimal.js at 20 significant digits.
3. Lane n pays `0.96 / (C(lanes, n) / C(lanes + extra, n))`, rounded half up to two decimals, where the extra count is 1 on Easy, 3 on Medium, 5 on Hard and 10 on Expert. A lane is crossed while the hidden multiplier is at least the lane's multiplier. The same hidden multiplier decides every lane of the bet, so how far the chicken can get is fixed when the bet is placed.

The first bet on a seed pair has nonce 0. Code: [chicken-cross.mjs](../../provably-fair/chicken-cross.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "Chicken Cross", Current Logic (since 2026-06-12).

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 19 reference cases, the bet history, each of the 15 bets after its round, the bet records of bets 6 to 15, Rainbet's verifier for the first and the last bet, for seed 123 and for a second test input | Passed: every lane of the session crossed or lost exactly as the hidden multiplier our code computes says, and Rainbet's verifier shows the same highest payable lane |
| 03-game-logic | The rules, the game in a private window, every risk level with its first lane multipliers | Passed: every lane multiplier and win percentage of the session is the one our code computes |
| 04-rtp-payouts | The multiplier of every lane, the exact RTP of all 81 plans and the effect of the maximum payout | Computed: the exact RTP of all 81 plans |
| 05-simulation | 1,000,000 simulated rounds on Easy | Passed: one chi-squared test of how many lanes the hidden multiplier reaches, result in `simulation.json` |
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
node rainbet/audits/chicken-cross/02-rng/verify.mjs
node rainbet/audits/chicken-cross/04-rtp-payouts/rtp.mjs
node rainbet/audits/chicken-cross/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `lanes.json`, `rtp-by-config.csv` and `enumeration.json`. `05-simulation/simulate.mjs` simulates 1,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/chicken-cross/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fgchicken20261127gpj1`, set by the rotation that ended the Tower session. Server seed hash before play: `befc372a…3e5b`.
- 15 bets of 0.10, nonces 0 to 14, on all four risk levels, one to eight lanes. Eleven rounds were cashed out (1.04x to 1.94x), four were lost.
- Revealed server seed after the rotation: `57d2a42f…a91c`. Its SHA-256 is the hash shown before play. The next hash shown before play, `fae0c987…e00e`, became the active hash after the rotation.
- The server answers every lane with its multiplier and win percentage. All of them are the values our code computes, and every lane was crossed or lost as the hidden multiplier says: bet 10 on Medium, for example, has the hidden multiplier 1.7560 and was lost on the fifth lane (1.94x).

