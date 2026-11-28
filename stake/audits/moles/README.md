# Stake Moles

Status: audited. The commitment, the random numbers, the multiplier rule, the exact RTP and the simulation are checked on one session of 21 bets.

## The Game

The board has 7 holes. The player sets the number of moles, 1 to 6, and places a bet. In every round the moles sit in new holes and the player picks one hole. A hole with a mole wins the round and raises the multiplier, an empty hole ends the game and the bet is lost. The player can cash out after every round won. A game lasts up to 8 rounds with one mole and up to 9 rounds with two to six moles. All rounds are fixed when the bet is placed.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round of the HMAC, starting at round 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per mole and round of the game, and the floats run on from one round of the game to the next. Six moles over nine rounds need 54 floats, so the bytes run into round 6 of the HMAC.
3. The holes are numbered 0 to 6 from the top left to the bottom right. In every round of the game the pool starts with all 7 holes. For every mole: `index = floor(float × holes left)`, the hole at that index gets the mole and leaves the pool.
4. After `n` rounds won the multiplier is `0.98 × (7 / moles)ⁿ`. The payout is the bet amount times this value.

The first bet after a rotation has nonce 1. Code: [moles.mjs](../../provably-fair/moles.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), sections "Moles" and "Shuffle of Game Events". The documentation does not give the multiplier. The rule in step 4 is taken from the game.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 23 reference cases, the bet history, each of the 21 bets after its game and on its bet record, the totals after every round won, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: the moles of every round of all 21 bets reproduce, 184 rounds in all, Stake's own calculation shows the same bytes, the same floats and the same holes in the same order as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window and the multiplier of the first round with 1 to 6 moles | Passed: 6.86×, 3.43×, 2.29×, 1.72×, 1.37× and 1.14×, each 0.98 × 7 / moles |
| 04-rtp-payouts | The multiplier rule and the exact chance and RTP of cashing out after every possible number of rounds | Passed: RTP 97.999999 % to 98.000001 % |
| 05-simulation | 10,000,000 simulated games | Passed: one chi-squared test of every draw of the first three rounds against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 88 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/moles/02-rng/verify.mjs
node stake/audits/moles/04-rtp-payouts/rtp.mjs
node stake/audits/moles/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/moles/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgmoles20261121sjv7`, set before the first bet. Server seed hash before play: `5cd46129…09a8`.
- 21 bets of 0.01 USDT, nonces 1 to 21: 5 with one mole, 2 with two, 5 with three, 3 with four, 2 with five and 4 with six. 28 rounds were played and 13 of them won. 6 bets were cashed out and 15 ended on an empty hole. The first 15 bets followed the plan. Bets 16 to 21 were added until a bet had been cashed out with one, three and six moles.
- Revealed server seed after the rotation: `33c599bd…e86d`. Its SHA-256 is the hash shown before play. The next hash shown before play, `61953865…d2f4`, became the active hash after the rotation.
- Every bet reproduces. A bet record shows the moles of all rounds of the bet, also of the rounds that were not played: in all 184 rounds of the 21 bets the moles sit in the holes our code computes from the seed.
- The total multiplier, the total profit and the multiplier of the next round after every round won are on screenshots, 13 in all: 1.14×, 1.33× and 1.56× with six moles, 1.37× and 1.92× with five, 1.72× with four, 2.29× with three, 3.43× with two and 6.86× with one.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same holes in the same order as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The RTP is 98 %.** With `m` moles a pick wins with the chance `m / 7` and multiplies the stake by `7 / m`, and the factor 0.98 is taken once. So the RTP is 98 % for every number of moles and every number of rounds. Playing on costs nothing on average.
2. **Stake pays the exact multiplier.** With three moles the game shows 2.29× after one round. The bet paid 0.02286667 on 0.01, which is 0.01 × 0.98 × 7 / 3. After three rounds with six moles the game showed 1.56× and paid 0.01556204.
3. **Stake's documentation does not give the multiplier.** It describes how the moles are placed. The rule `0.98 × (7 / moles)ⁿ` is read from the game: 15 different multipliers seen in the session all follow it.
4. **The holes are almost perfectly even.** 2³² is not a multiple of 7, 6, 5 or 3, so some holes are very slightly likelier than others. The RTP of a fixed pick stays between 97.999999 % and 98.000001 %.
5. **Stake computes Moles with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `molestest`, nonce 82820 and one mole, the four bytes give 0.142857169034 and put the mole of the first round into hole 1. The first three bytes alone give 0.142857134342 and would put it into hole 0. Stake's calculation page shows hole 1.
6. **The highest multiplier is 5,649,504.98×.** It needs eight rounds won with one mole. The chance is 1 in 5,764,801.

## Open

- Coverage of the multiplier steps. The session showed 15 of the 53 steps and paid 6 of them, the highest being 6.86×. The longest game won three rounds. The later steps, up to 5,649,504.98×, follow from the same rule but were not reached.
