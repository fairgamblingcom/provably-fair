# Shuffle Tower

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 15 rounds. The game is listed as Tower and its bets are listed as Waifu Tower.

## The Game

The tower has nine rows. In every row some tiles are safe and the others hold a poison apple. The player places the bet and picks one tile per row, from the bottom up. Every safe pick raises the multiplier, and after any of them the player can cash out the stake times the current multiplier. A poison apple ends the round and the stake is lost. The difficulty sets the row: easy has 4 tiles of which 3 are safe, medium 3 and 2, hard 2 and 1, expert 3 and 1, master 4 and 1.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, one round of 32 bytes for every eight floats
2. One float per safe tile, row after row from the bottom, each from four bytes: `float = b0/256 + b1/256² + b2/256³ + b3/256⁴`
3. `position = floor(float × tiles left in the row)`. The tile at that position is safe and leaves the row, so the next float of the row picks among the tiles left.
4. `multiplier after r rows = 0.98 × (tiles in a row / safe tiles)^r`

All nine rows are fixed when the bet is placed. The first round after a rotation has nonce 1. Code: [tower.mjs](../../provably-fair/tower.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Tower". The byte and float steps are in "Implementation". The documentation gives steps 1 to 3. Step 4 follows from the multipliers Shuffle's server sent in the session.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the game after every row that was passed and after every round, the bet record of each of the 15 rounds, Shuffle's verifier for the first and the last round, for seed 123 and for the precision test | Passed: all 15 rounds reproduce. At the end of every round Shuffle's server sends the safe tiles of all nine rows, and all of them are the ones our code computes. Shuffle's verifier shows the same towers, and the precision test shows that all four bytes are used. Two standard screenshots do not apply, because Shuffle's verifier shows no calculation steps |
| 03-game-logic | The tower at each of the five difficulties at a bet amount of 0.1 and the description under the game | Passed: the 18 multipliers Shuffle sent after rows that were passed are the ones of the formula, and so is everything the game stated after each of them. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | The multiplier rule, the chance, the multiplier and the RTP of all 45 plans | Passed: RTP 98 % at every difficulty and for every number of rows |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the positions of the 27 draws of an easy tower against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 14 standard screenshots and 72 extras, all 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-22 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/tower/02-rng/verify.mjs
node shuffle/audits/tower/04-rtp-payouts/rtp.mjs
node shuffle/audits/tower/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/tower/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-22

- Client seed `fgtower20261122m6ys`, set before the first bet. Server seed hash before play: `bc230fba…9229`.
- 15 rounds of 0.01 USDT, nonces 1 to 15: 4 at easy, 3 at medium, 3 at hard, 3 at expert and 2 at master. 7 rounds were cashed out, after 1 to 5 rows and at 1.3067× to 4.1297×: all 4 at easy, 2 at medium and 1 at master. 8 rounds ended on a poison apple, among them all at hard and expert.
- Revealed server seed after the rotation: `1fe3257c…39ef`. Its SHA-256 is the hash shown before play. The next hash shown before play, `ff197853…b5d5`, became the active hash after the rotation.
- Every round reproduces: the safe tiles of all nine rows, which picks were safe, the multiplier after every row and the payout.
- After every row that was passed the game states the amount to cash out, the current multiplier and the multiplier of the next row. All of them follow from the formula.
- Shuffle's verifier shows the same tower as our code for the first round, the last round, seed 123 at master and the precision test.
- The balance the game showed before every bet and after every round fits the payouts.

## Notes

- A round is one bet with one nonce, however many rows are played. The server's answers during the round carry no tower. The safe tiles come with the answer that ends the round.
- The multiplier Shuffle's server sends has about 20 digits. At medium it is a little above the exact value, for example 1.470000000000000147 for 1.47. The difference is far too small to change a payout.
- Shuffle's verifier shows the tower for a game, a client seed, a server seed, a nonce and a difficulty. It shows neither the bytes nor the floats, so the two standard screenshots of the calculation steps do not apply. The safe tiles in the server's answer at the end of every round take their place.
- The answers of Shuffle's server can be read in the network tab of the browser's developer tools.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.
- Before the session the seed pair was rotated once more without a bet in between. The screenshot of the seeds before play was taken after that.

## Open

- A safe pick at hard and at expert. All six rounds at these difficulties ended on the first or second pick. Their multipliers rest on the rule, which the rounds at easy, medium and master confirm.
- A round over all nine rows, and what the game does after the ninth row.
