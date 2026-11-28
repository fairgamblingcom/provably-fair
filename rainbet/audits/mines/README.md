# Rainbet Mines

Status: audited. The commitment, the mine placement, the multipliers, the exact RTP of every plan and the simulation are checked on one session of 15 rounds.

## The Game

The player picks a grid of 25, 36, 49 or 64 tiles and a number of mines from 1 to one less than the tiles, places the bet and reveals tiles one by one. Every safe tile raises the multiplier; a mine ends the round and the bet is lost; the player can cash out at any time. The game states an RTP of 96.00 %, a maximum multiplier of 1,000,000× and a maximum payout of 1,000,000, and pays out at once when a round reaches either. Bets run from 0.10 to 6,000.

## How a Result Is Computed

1. A stream of 32-bit numbers: `HMAC-SHA512(key = serverSeed, message = "clientSeed:nonce:mines:step")`, each digest cut into sixteen numbers.
2. A partial Fisher-Yates shuffle from the end of the tiles 0 to n − 1 places the mines: for i from n − 1 down to n − m, an unbiased position j from 0 to i is drawn (numbers that would favour some positions are skipped) and positions i and j are swapped. The mines are the last m positions.
3. After k safe tiles the multiplier is `0.96 × C(n, k) / C(n − m, k)`, at most 1,000,000.

Tiles are numbered from 0 at the top left, row by row. The first bet on a seed pair has nonce 0. Code: [mines.mjs](../../provably-fair/mines.mjs). Specification: [Rainbet's verifier code](../../docs/provably-fair-2026-11-27.md), section "Mines", Current Logic, for steps 1 and 2. Step 3 is read from the game and every multiplier of the session.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 19 reference cases, the bet history, each of the 15 rounds after it ended, the bet records of rounds 6 to 15, Rainbet's verifier for the first and the last round, for seed 123 and for the precision test | Passed: every revealed tile of the session is safe or a mine as our code places them, and Rainbet's verifier shows the same boards as our code for all four inputs |
| 03-game-logic | The rules, the game in a private window, the lowest and the highest mine setting and an odd one | Passed: every multiplier of the session is 0.96 × C(n, k) / C(n − m, k) |
| 04-rtp-payouts | The payout rule, the cap and the exact RTP of all 4,122 plans | Computed: the exact RTP of all 4,122 plans |
| 05-simulation | 1,000,000 simulated boards | Passed: one chi-squared test of how often each tile holds a mine, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 37 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node.js and no packages:

```
node rainbet/audits/mines/02-rng/verify.mjs
node rainbet/audits/mines/04-rtp-payouts/rtp.mjs
node rainbet/audits/mines/05-simulation/simulate.mjs
```

`02-rng/verify.mjs` checks the seed commitment and every reference case and fails on any difference. `04-rtp-payouts/rtp.mjs` computes the exact figures and writes `rtp-by-config.csv` and `enumeration.json`. `05-simulation/simulate.mjs` simulates 1,000,000 rounds and writes `simulation.json` and the charts; with another number as an argument it only prints the result. `node rainbet/audits/mines/run.mjs` runs all three in order.

## The Session of 2026-11-27

- Client seed `fgmines20261127jzxc`, set by the rotation that ended the Keno session. Server seed hash before play: `259e9f18…2082`.
- 15 rounds of 0.10, nonces 0 to 14, on all four grids with 1 to 24 mines and 1 to 6 revealed tiles. 12 rounds were cashed out or won, 3 hit a mine.
- Round 1 was played with 24 mines on 25 tiles: the slider of the game counts gems, not mines, and was set to 1. Its only tile was the gem and paid 24 times the bet, 2.40.
- Revealed server seed after the rotation: `a2982c97…1966`. Its SHA-256 is the hash shown before play. The next hash shown before play, `aa5df9cc…42dc`, became the active hash after the rotation.
- Every multiplier the game showed and the bet records list is 0.96 × C(n, k) / C(n − m, k): for example 1.04× for 2 tiles with 1 mine on 25, 1.20× for 5 tiles with 1 mine on 25, 24× for 1 tile with 24 mines on 25.

## Open

- The payout of a round to more than two decimals: the session's bet records show two decimals only.
