# Shuffle Blitz

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 15 bets.

## The Game

The player sets a number of cards from 5 to 36 and bets. The game draws that many cards from an unlimited deck, so a card can come again. The bet wins when all cards drawn are different. The more cards, the higher the multiplier: 1.19× for 5 cards, 2.46× for 10 and 15,181,603.61× for 36.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, one round of 32 bytes for every eight cards
2. One float per card, each from four bytes: `float = b0/256 + b1/256² + b2/256³ + b3/256⁴`
3. `card = floor(float × 52)`: the four twos, the four threes, up to the four aces
4. The bet wins when no card of the first n repeats an earlier one.
5. `multiplier = 0.98 × 52ⁿ / (52 × 51 × … × (52 − n + 1))`

The first bet after a rotation has nonce 1. Code: [blitz.mjs](../../provably-fair/blitz.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Blitz". The byte and float steps are in "Implementation". The documentation gives steps 1 to 4. Step 5 follows from the multipliers the game states.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the board after every bet, the bet record of each of the 15 bets, Shuffle's verifier for the first and the last bet, for seed 123 and for the precision test | Passed: all 15 bets reproduce. Shuffle's server sends the cards with every bet, and all of them are the ones our code computes. Shuffle's verifier shows the same cards, and the precision test shows that all four bytes are used. Two standard screenshots do not apply, because Shuffle's verifier shows no calculation steps |
| 03-game-logic | The game at a bet amount of 0.1 for every number of cards from 5 to 36, and the description under the game | Passed: all 32 multipliers the game states follow from the rule, and the three winning bets of the session paid it. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | The payout rule, the 32 settings as the game states them, the chance, the multiplier and the RTP of every setting | Passed: RTP 98 % at every setting |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the cards at 16 places against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 14 standard screenshots and 81 extras, all 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-23 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/blitz/02-rng/verify.mjs
node shuffle/audits/blitz/04-rtp-payouts/rtp.mjs
node shuffle/audits/blitz/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`, and checks what the game states in `04-rtp-payouts/` against the rule. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/blitz/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-23

- Client seed `fgblitz20261123mdxs`, set before the first bet. Server seed hash before play: `2b87cb06…f0a1`.
- 15 bets of 0.01 USDT, nonces 1 to 15, with 5, 6, 7, 8, 9, 10, 12, 13, 15, 18, 20, 25, 30 and 36 cards. 3 bets won: 5 cards at 1.1947×, 7 cards at 1.4942× and 9 cards at 2.0406×. 12 lost on a card that came twice.
- Revealed server seed after the rotation: `0d6db5e3…87d5`. Its SHA-256 is the hash shown before play. The next hash shown before play, `e186d4be…9cc8`, became the active hash after the rotation.
- Every bet reproduces: the cards, win or loss, the multiplier and the payout.
- Shuffle's verifier shows the same 52 cards as our code for the first bet, the last bet, seed 123 and the precision test.
- The balance the game showed before and after every bet fits the payouts.

## Notes

- Two cards are the same when rank and suit agree. Two kings of different suits are different cards.
- Shuffle's server also sends how many cards come before the first card that repeats, and the bet record shows it as "Cards Before Duplicate". It counts on past the cards of the bet: the winning bet on 7 cards has 13 there.
- Shuffle's verifier shows 52 cards in the order of the floats for a game, a client seed, a server seed and a nonce. It shows neither the bytes nor the floats, so the two standard screenshots of the calculation steps do not apply. The cards in the server's answer to every bet take their place.
- The answers of Shuffle's server can be read in the network tab of the browser's developer tools.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.
- Before the session the seed pair was rotated once more without a bet in between. The screenshot of the seeds before play was taken after that.

## Open

- A winning bet with more than 9 cards. The higher multipliers rest on the rule and on the 32 values the game states.
