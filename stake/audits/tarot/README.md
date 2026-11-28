# Stake Tarot

Status: audited. The commitment, the random numbers, the card tables, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

Three cards are dealt from left to right: a grey Minor Arcana card, a gold Major Arcana card and a second grey Minor Arcana card. Every card carries a multiplier. The final multiplier is the product of the three, and the bet pays the bet amount times the final multiplier. A grey card can carry 0×, which makes the whole bet pay nothing. The four difficulties have their own multipliers and chances for both kinds of card.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per card, three in total.
3. The cards of a deck are lined up from the lowest multiplier to the highest, each with a range as wide as its chance. The float picks the card in whose range it falls. On easy a grey card is 0× up to 0.10, 0.4× up to 0.70, 1.1× up to 0.80, 1.5× up to 0.90 and 2× above.
4. `final multiplier = card 1 × card 2 × card 3`

The first bet after a rotation has nonce 1. Code: [tarot.mjs](../../provably-fair/tarot.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Tarot". The documentation refers to the pay table of the game and to the calculation page for the multipliers and chances. Both are read there, one screenshot per table.

| Difficulty | Grey cards: multiplier (chance) | Gold cards: multiplier (chance) |
|---|---|---|
| Easy | 0× (10 %), 0.4× (60 %), 1.1× (10 %), 1.5× (10 %), 2× (10 %) | 1× (51 %), 2× (22 %), 3× (10 %), 4× (10 %), 5× (7 %) |
| Medium | 0× (19 %), 0.3× (50 %), 0.6× (15 %), 2× (9 %), 4× (7 %) | 1× (55 %), 2× (23 %), 3× (13 %), 5× (6 %), 10× (3 %) |
| Hard | 0× (26 %), 0.15× (40 %), 0.55× (20 %), 2× (9 %), 7× (5 %) | 1× (60 %), 2× (26 %), 4× (10 %), 8× (3 %), 24× (1 %) |
| Expert | 0× (47 %), 0.15× (20 %), 0.35× (20 %), 3× (10 %), 10× (3 %) | 1× (60 %), 2× (30 %), 5× (8 %), 10× (1.5 %), 50× (0.5 %) |

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 17 reference cases, the bet history, each of the 15 bets after its deal and on its bet record, Stake's verifier with its calculation for the first and the last bet, the float ranges of every difficulty on Stake's calculation page, the precision test | Passed: the final multiplier of all 15 bets reproduces, Stake's own calculation shows the same bytes, the same floats and the same cards as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window and the pay table of every difficulty: the ten cards and the whole list of final multipliers | Passed: the eight card tables are the tables in the code, and all 173 listed final multipliers are products of them with the chance the game states |
| 04-rtp-payouts | The card tables, the exact chance of every final multiplier and the exact RTP of every difficulty | Passed: RTP 97.999999 % to 98.000000 % |
| 05-simulation | 10,000,000 simulated deals | Passed: one chi-squared test of the card at each of the three positions against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 66 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/tarot/02-rng/verify.mjs
node stake/audits/tarot/04-rtp-payouts/rtp.mjs
node stake/audits/tarot/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/tarot/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgtarot20261121ksm1`, set before the first bet. Server seed hash before play: `535638c2…1c95`.
- 15 bets of 0.01 USDT, nonces 1 to 15: 4 on easy, 4 on medium, 4 on hard and 3 on expert. 7 bets paid more than the bet, 3 paid less and 5 paid nothing. The highest final multiplier was 30.80× on hard, from 7×, 8× and 0.55×.
- Revealed server seed after the rotation: `62b2c4d9…4b28`. Its SHA-256 is the hash shown before play. The next hash shown before play, `18584adc…ed2a`, became the active hash after the rotation.
- Every bet reproduces: the final multiplier, the payout and the change of the balance for all 15. The multipliers of the single cards are printed on the card images. They are on the screenshot and on the bet record of every bet.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same three card multipliers as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The RTP is 98 %.** On every difficulty a grey card returns 0.7 on average and a gold card 2.0, and 0.7 × 2.0 × 0.7 is 0.98. Counted over all floats the RTP is 97.999999 % to 98.000000 %.
2. **Many deals pay nothing.** A single grey 0× card ends the bet with 0×. That happens in 19.00 % of the deals on easy, 34.39 % on medium, 45.24 % on hard and 71.91 % on expert. A final multiplier above 1 comes up in 24.00 %, 19.35 %, 13.29 % and 8.63 % of the deals.
3. **Stake pays the exact product.** In bet 15 the cards were 0.15×, 2× and 0.35×, a product of 0.105. The game showed 0.11× and paid 0.00105 on a bet of 0.01.
4. **The highest multipliers are rare.** They are 20× on easy, 160× on medium, 1,176× on hard and 5,000× on expert, with a chance of 0.07 %, 0.0147 %, 0.0025 % and 0.00045 %. The last one is 1 deal in 222,222.
5. **The list of final multipliers in the game matches the card tables.** All 173 rows are products of three cards with the chance that follows from the card chances. Two details are display effects: on expert the product 0.525 appears as two rows, 0.52× and 0.53×, and 5,000× is listed with 0.0004 % where the exact value is 0.00045 %.
6. **Stake computes Tarot with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `tarottest`, nonce 4957163 and difficulty easy, the four bytes give 0.800000004 for the first card, which lies in the range of 1.5×. The first three bytes alone give 0.799999952, in the range of 1.1×. Stake's calculation page shows 1.5× and the final multiplier 0.60×, not 0.44×.

## Notes

A bet record shows the loss in the payout field when the final multiplier is below 1: bet 15 is listed with −0.00895. The balance moved by −0.00895, so the payout was 0.00105.

## Open

- Coverage of the cards. The session dealt 45 cards and showed 25 of the 40 kinds of card. Among the 15 that did not come up are the gold 24× on hard and the gold 5×, 10× and 50× on expert, and no final multiplier above 30.80× was paid.
