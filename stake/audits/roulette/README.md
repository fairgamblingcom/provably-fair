# Stake Roulette

Status: audited. The commitment, the random numbers, the payouts, the exact RTP and the simulation are checked on one session of 16 bets.

## The Game

A European wheel with the pockets 0 to 36. The player puts chips on the fields of the board: single numbers, the three dozens, the three rows of twelve numbers, red or black, odd or even, 1 to 18 or 19 to 36. The wheel is spun once and every chip on a field that covers the pocket is paid.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. `float = b0/256 + b1/256² + b2/256³ + b3/256⁴` from the first four bytes of the digest
3. `pocket = floor(float × 37)`
4. A chip on a single number pays 36 times its amount, on a dozen or a row 3 times, on the six even-chance fields 2 times. Every amount includes the stake.

The first bet after a rotation has nonce 1. Code: [roulette.mjs](../../provably-fair/roulette.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Roulette Roll". The documentation does not give the multipliers. They are taken from the payouts of the session.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the board and the bet record of each of the 16 bets, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: the pocket of all 16 bets reproduces, Stake's own calculation shows the same bytes, the same float and the same pocket as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window and the board with a chip on red, on a single number and on a dozen | Passed: 49 fields, the colours and rows of the board as the code has them |
| 04-rtp-payouts | The payout of every field, its exact chance and its exact RTP | Passed: RTP 97.297297 % to 97.297298 % for all 49 fields |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the pockets against their exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 51 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/roulette/02-rng/verify.mjs
node stake/audits/roulette/04-rtp-payouts/rtp.mjs
node stake/audits/roulette/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/roulette/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgroulette20261121acio`, set before the first bet. Server seed hash before play: `9226ebe3…a8c6`.
- 16 bets, nonces 1 to 16. Bets 1 to 15 were one chip of 0.01 USDT on one field, three bets each on red, odd, the first dozen, the top row and the number 17. Bet 16 was one chip of 0.01 on each of the numbers 0 to 17, 0.18 in total, to see a single number paid.
- Revealed server seed after the rotation: `a38c1554…1fa9`. Its SHA-256 is the hash shown before play. The next hash shown before play, `2d984445…ca28`, became the active hash after the rotation.
- Every bet reproduces: the pocket of all 16 spins is the pocket our code computes from the seed, and every payout matches. Red and odd paid 0.02, the dozen and the row paid 0.03, and the number 8 paid 0.36 on its chip of 0.01.
- For the first and the last bet Stake's calculation page shows the same bytes, the same float and the same pocket as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The RTP is 97.30 % on every field.** A single number pays 36× and hits in 1 of 37 pockets, a dozen pays 3× and hits in 12, an even-chance field pays 2× and hits in 18. All return 36/37 of the stake. The house edge is 2.70 %, the edge of a European wheel with one zero.
2. **The pockets are almost perfectly even.** Seven pockets are produced by 116,080,198 of the 2³² floats and thirty by 116,080,197. The RTP of a field moves by less than 0.000001 percentage points with the pockets it covers.
3. **Stake computes Roulette with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `roulettetest` and nonce 1658607, the four bytes give 0.054054063046 and pocket 2. The first three bytes alone give 0.054054021835 and pocket 1. Stake's calculation page shows 2.
4. **The history shows the multiplier of the whole bet.** For bet 16 the history shows 2.00×: 0.36 paid on 0.18 staked. The chip on the winning number itself was paid 36×.

## Open

- Fields not played in the session: black, even, 1 to 18, 19 to 36, the second and third dozen and the two lower rows. Their payouts follow from the same rule.
