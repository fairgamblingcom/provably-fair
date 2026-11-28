# Shuffle Chicken

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 15 rounds.

## The Game

A chicken crosses a road lane by lane. Every lane it crosses raises the multiplier, and after any lane the player can cash out the stake times the current multiplier. One lane is the danger lane. When the chicken steps onto it, the round ends and the stake is lost. The difficulty sets how many lanes can be crossed at most: 19 at easy, 17 at medium, 15 at hard and 10 at expert.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, round 0 for the first eight floats and round 1 for the ninth and tenth
2. 20 minus the number of lanes of the difficulty floats, each from four bytes: 1 float at easy, 3 at medium, 5 at hard and 10 at expert
3. `value = floor(float × (20 − index))` for the floats with index 0, 1, 2 and so on
4. The danger lane is the smallest value. Lanes are counted from 0, so the lanes before it are safe.
5. `multiplier after n lanes = 0.98 ÷ the chance that the first n lanes are safe`

The danger lane is fixed when the bet is placed. The first round after a rotation has nonce 1. Code: [chicken.mjs](../../provably-fair/chicken.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Chicken". The byte and float steps are in "Implementation". The documentation gives steps 1 to 4. Step 5 follows from the multipliers the game lists and Shuffle's server sent.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, the game after every lane that was crossed and after every round, the bet record of each of the 15 rounds, Shuffle's verifier for the first and the last round, for seed 123 and for the precision test | Passed: all 15 danger lanes reproduce. Shuffle's verifier names the same death lanes, and the precision test shows that all four bytes are used. Two standard screenshots do not apply, because Shuffle's verifier shows no calculation steps |
| 03-game-logic | The road with its lane multipliers at each of the four difficulties at a bet amount of 0.1 and the description under the game | Passed: the 53 multipliers Shuffle sent after lanes that were crossed are the ones of the formula, and so is everything the game stated after each of them. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | The multiplier rule, the lane multipliers as the game lists them, the chance, the multiplier and the RTP of all 61 plans | Passed: RTP 98 % at every difficulty and for every number of lanes |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the values of the ten draws against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 14 standard screenshots and 106 extras, all 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-23 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/chicken/02-rng/verify.mjs
node shuffle/audits/chicken/04-rtp-payouts/rtp.mjs
node shuffle/audits/chicken/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` checks the lane multipliers the game shows against the rule, computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/chicken/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-23

- Client seed `fgchicken20261123yqqu`, set before the first bet. Server seed hash before play: `a42a0788…b64c`.
- 15 rounds of 0.01 USDT, nonces 1 to 15: 4 at easy, 4 at medium, 4 at hard and 3 at expert. 12 rounds were cashed out, after 1 to 10 lanes and at 1.1529× to 3.0692×. 3 rounds ended on the danger lane: one at hard and one at expert on the first lane, and one at easy on the fifteenth, after 14 safe lanes.
- Revealed server seed after the rotation: `24875544…4194`. Its SHA-256 is the hash shown before play. The next hash shown before play, `a0787822…82ec`, became the active hash after the rotation.
- Every round reproduces: the danger lane, the multiplier after every lane and the payout.
- After every lane that was crossed the game states the amount to cash out, the current multiplier and the multiplier of the next lane. All of them follow from the formula.
- Shuffle's verifier names the same death lane as our code for the first round, the last round, seed 123 at easy and the precision test.
- The balance the game showed before every bet and after every round fits the payouts.

## Notes

- The bet record and Shuffle's verifier count the lanes from 1 and call the danger lane the death lane. The record of a round that was cashed out names the number of lanes crossed as its lane number, the record of a lost round the death lane.
- A round is one bet with one nonce, however many lanes are crossed. The server's answers during the round carry no result. The list of lanes comes with the answer that ends the round.
- The first five rounds were played shortly after midnight and the other ten about eleven hours later, on the same seed pair. Round 6 was started, left open after two lanes and finished later. The server's answer to its second lane is not on file, the answer that ends the round lists it.
- Shuffle's verifier shows the difficulty, the last lane that can be crossed with its multiplier, and the death lane. It shows neither the bytes nor the floats, so the two standard screenshots of the calculation steps do not apply. The list of lanes in the server's answer at the end of every round takes their place.
- The answers of Shuffle's server can be read in the network tab of the browser's developer tools.
- A screenshot of the road shows the first five lanes. The lists of all lane multipliers in `04-rtp-payouts/payouts.json` were read from the page.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.
- Before the session the seed pair was rotated once more without a bet in between. The screenshot of the seeds before play was taken after that.

## Open

- Screenshots of the lane multipliers beyond the fifth lane.
- A round that crosses all lanes of a difficulty, and what the game does then.
