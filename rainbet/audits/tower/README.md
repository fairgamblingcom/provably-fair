# Rainbet Tower

Status: audited. The commitment, every row, the multipliers, the exact RTP of all 40 plans and the simulation are checked on one session of 15 bets.

## The Game

A tower of eight rows. The player picks a risk level and climbs row by row, one tile per row, and can cash out after any row. Easy has four tiles per row with one trap, Medium three tiles with one trap, Hard two tiles with one safe tile, Expert three tiles with one safe tile, Master four tiles with one safe tile. A trap ends the round and the bet is lost. The game states an RTP of 96.00 % and a maximum payout of 1,000,000. Bets run from 0.10 to 10,000.

## How a Result Is Computed

1. For each row a fresh stream of 32-bit numbers: `HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:row:tower:step")`, row 1 is the bottom row.
2. The first number below the largest multiple of the tile count under 2^32 is taken modulo the tile count. On Easy and Medium that tile is the trap, on Hard, Expert and Master it is the only safe tile.
3. After n rows the multiplier is `(tiles / safe)^(n-1) × (tiles × 0.96 / safe)`, rounded down to two decimals. The bet pays the multiplier of the last row climbed.

The first bet on a seed pair has nonce 0. Code: [tower.mjs](../../provably-fair/tower.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "Tower", Current Logic (since 2026-06-12). The multipliers are not in that code and not in the rules; they are in the game's own code, see `04-rtp-payouts/ladder.json`.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, the bets after their rounds, the bet records of bets 2, 4 and 6 to 15, Rainbet's verifier for the first and the last bet, for seed 123 and for a second test input | Passed: all 120 rows of the 15 rounds (the server reveals all eight rows at the end) are the rows our code computes, and Rainbet's verifier shows the same rows |
| 03-game-logic | The rules, the game in a private window, the board of Easy, Medium and Hard, the lowest, the highest and a middle risk level | Passed: every multiplier of the session is the ladder value of its row |
| 04-rtp-payouts | The multiplier ladder of every risk level, the exact RTP of all 40 plans and the effect of the maximum payout | Computed: the exact RTP of all 40 plans |
| 05-simulation | 1,000,000 simulated rounds on Easy | Passed: one chi-squared test of the row the trap is hit in, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 43 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node.js and no packages:

```
node rainbet/audits/tower/02-rng/verify.mjs
node rainbet/audits/tower/04-rtp-payouts/rtp.mjs
node rainbet/audits/tower/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `rtp-by-config.csv` and `enumeration.json`. `05-simulation/simulate.mjs` simulates 1,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/tower/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fgtower20261127hagi`, set by the rotation that ended the Roulette session. Server seed hash before play: `fce2533e…8013`.
- 15 bets of 0.10, nonces 0 to 14, on all five risk levels, climbing one to five rows. Nine rounds were cashed out (1.28x to 4.04x), six hit a trap.
- Revealed server seed after the rotation: `5a8b45fe…2a34`. Its SHA-256 is the hash shown before play. The next hash shown before play, `befc372a…3e5b`, became the active hash after the rotation.
- At the end of every round the server sends all eight rows, the picked tiles and the multiplier after each row. All 120 rows are the rows our code computes, and every multiplier is the ladder value of its row.

