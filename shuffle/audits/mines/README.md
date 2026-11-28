# Shuffle Mines

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 15 rounds.

## The Game

The board has 25 tiles. The player sets 1 to 24 mines, places the bet and reveals tiles one by one. Every safe tile raises the multiplier, and after any safe tile the player can cash out the stake times the current multiplier. A mine ends the round and the stake is lost. The highest multiplier is 5,148,297×, for 13 safe tiles with 12 mines or 12 safe tiles with 13 mines.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, one round of 32 bytes for every eight mines
2. One float per mine, each from four bytes: `float = b0/256 + b1/256² + b2/256³ + b3/256⁴`
3. `value = floor(float × (25 − index))` for the mines with index 0, 1, 2 and so on
4. The value counts through the tiles that hold no mine yet: value 0 is the lowest of them. That tile gets the mine.
5. `multiplier after g safe tiles = 0.99 × (25 × 24 × …) / ((25 − mines) × (24 − mines) × …)` with g factors above and below the line

All mines are placed when the bet is placed. The first round after a rotation has nonce 1. Code: [mines.mjs](../../provably-fair/mines.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Mines". The byte and float steps are in "Implementation". The documentation gives steps 1 to 4. Step 5 follows from the multipliers Shuffle's server sent in the session.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the game after every safe tile and after every round, the bet record of each of the 15 rounds, Shuffle's verifier for the first and the last round, for seed 123 and for the precision test | Passed: all 15 rounds reproduce. At the end of every round Shuffle's server sends the mines in the order placed, and all of them are the ones our code computes, in the same order. Shuffle's verifier shows the same mines, and the precision test shows that all four bytes are used. Two standard screenshots do not apply, because Shuffle's verifier shows no calculation steps |
| 03-game-logic | The game with 1, 7 and 24 mines at a bet amount of 0.1 and the description under the game | Passed: the 33 multipliers Shuffle sent after safe tiles are the ones of the formula, and so is everything the game stated after each of them. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | The multiplier rule, the chance, the multiplier and the RTP of all 300 plans | Passed: RTP 99 % for every number of mines and every number of safe tiles |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the values of the 24 draws against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 14 standard screenshots and 85 extras, all 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-22 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/mines/02-rng/verify.mjs
node shuffle/audits/mines/04-rtp-payouts/rtp.mjs
node shuffle/audits/mines/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/mines/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-22

- Client seed `fgmines20261122g2jo`, set before the first bet. Server seed hash before play: `c03e49c8…49ab`.
- 15 rounds of 0.01 USDT, nonces 1 to 15, with 1, 2, 3, 4, 5, 6, 7, 10, 12, 15, 20, 23 and 24 mines. 40 tiles were revealed, 33 of them safe. 8 rounds were cashed out, at 1.2375× to 3.2310×, and 7 ended on a mine.
- Revealed server seed after the rotation: `4976f930…8eda`. Its SHA-256 is the hash shown before play. The next hash shown before play, `4b4d98fc…d780`, became the active hash after the rotation.
- Every round reproduces: the mines in the order placed, which of the revealed tiles were safe, the multiplier after every safe tile and the payout.
- After every safe tile the game states the amount to cash out, the current multiplier and the multiplier of the next tile. All of them follow from the formula.
- Shuffle's verifier shows the same mines as our code for the first round, the last round, seed 123 and the precision test.
- The balance the game showed before every bet and after every round is the one that follows from the payouts.

## Notes

- The tiles are numbered column by column: tiles 0 to 4 are the left column from top to bottom, tiles 5 to 9 the next one.
- A round is one bet with one nonce, however many tiles are revealed. The server's answer to the bet and to every tile carries no mine. The mines come with the answer that ends the round.
- The multiplier Shuffle's server sends after a safe tile has about 20 digits. It agrees with the exact fraction to 18 decimals, the last digits differ by rounding inside Shuffle's calculation.
- Shuffle's verifier shows the mines on the board for a game, a client seed, a server seed, a nonce and a number of mines. It shows neither the order of the mines nor the bytes or the floats, so the two standard screenshots of the calculation steps do not apply. The mines in the server's answer at the end of every round, in the order placed, take their place.
- The answers of Shuffle's server can be read in the network tab of the browser's developer tools.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.
- Before the session the seed pair was rotated once more without a bet in between. The screenshot of the seeds before play was taken after that.

## Open

- Long rounds. The longest round of the session revealed 8 safe tiles with one mine. Higher multipliers rest on the formula.
- Whether the seed pair can be rotated while a round is open, and what happens to the round then.
