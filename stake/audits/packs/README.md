# Stake Packs

Status: audited. The commitment, the random numbers, the card table, the exact RTP and the simulation are checked on one session of 15 bets.

## The Game

A pack of five cards is opened. Every card carries a multiplier, and the bet pays the bet amount times the sum of the five multipliers. There are 240 different cards with 26 multipliers from 0.01× to 10,000×. Each of the five cards is drawn on its own from all 240, so a card can come up more than once in a pack. The game has no settings.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. One float is used per card, five in total.
3. The 240 cards are lined up from card 240 with the lowest multiplier to card 1 with the highest, each with its own range. The float picks the card in whose range it falls. The 30 cards with 0.01× have a range of 0.012 each, the single card with 10,000× has 0.0000001.
4. `total multiplier = card 1 + card 2 + card 3 + card 4 + card 5`

The first bet after a rotation has nonce 1. Code: [packs.mjs](../../provably-fair/packs.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Packs". The documentation refers to the pay table of the game and to the calculation page for the cards. The range of every card is read from the calculation page, the chance of every multiplier from the pay table of the game.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, each of the 15 bets after its pack was opened and on its bet record, Stake's verifier with its calculation for the first and the last bet, the start and the end of the card ranges on Stake's calculation page, two precision tests | Passed: all 75 cards of the 15 bets reproduce in their order, Stake's own calculation shows the same bytes, the same floats and the same cards as our code, and both precision tests show that all four bytes are used |
| 03-game-logic | The game as it opens in a private window and the pay table of the game with all 26 multipliers | Passed: for every multiplier the ranges of its cards add up to the chance the game states. Three standard screenshots do not apply, because the game has no settings |
| 04-rtp-payouts | The pay table, the range of each of the 240 cards and the exact RTP over all 2³² floats | Passed: RTP 97.9994 % |
| 05-simulation | 10,000,000 simulated packs | Passed: one chi-squared test of the multiplier of each of the five cards against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 13 standard screenshots and 59 extras, all 2880×1620. Three standard screenshots do not apply |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/packs/02-rng/verify.mjs
node stake/audits/packs/04-rtp-payouts/rtp.mjs
node stake/audits/packs/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/packs/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgpacks20261121cc46`, set before the first bet. Server seed hash before play: `ba8e39ad…e680`.
- 15 bets of 0.01 USDT, nonces 1 to 15. 2 packs paid more than the bet, 4.18× and 12.20×, and 13 paid less, from 0.06× to 0.78×.
- Revealed server seed after the rotation: `d0f30f1b…946b`. Its SHA-256 is the hash shown before play. The next hash shown before play, `63b6669b…6c2a`, became the active hash after the rotation.
- Every bet reproduces. The page names the number of every card: all 75 cards of the 15 packs are the cards our code computes from the seed, in the same order. The total multiplier, the payout and the change of the balance match for all 15.
- For the first and the last bet Stake's calculation page shows the same bytes, the same floats and the same five cards as our code.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The RTP is 98 %.** By the stated chances one card returns 0.196 of the bet on average, and five cards return 0.98.
2. **The payout is the sum of the five cards.** Stake's documentation describes how a card is picked and not how the five cards are paid. In all 15 bets the total multiplier is the sum of the five card multipliers: in bet 14 the cards 0.02×, 0.01×, 0.15×, 12× and 0.02× paid 12.20×.
3. **Most packs pay less than the bet.** Only 2 % of the cards carry 1× or more, and a pack reaches a total of 1× or more in 13.35 % of the cases. Every pack pays something: the lowest total is 0.05×.
4. **Stake computes Packs with the full precision it documents.** The documentation says four bytes make one random number. Two test inputs with server seed `fairgambling` and client seed `packstest` show it. At nonce 610567 the four bytes give 0.940000052 for the first card, in the range of card 100 with 0.5×, and the first three alone give 0.939999998, in the range of card 101 with 0.3×. Stake's calculation page shows card 100. At nonce 1772466, among the rarest cards, the four bytes give 0.999995035, in the range of card 3 with 1,000×, and three bytes give 0.999994993, in the range of card 4 with 650×. The page shows card 3.

## Notes

- The game also keeps a collection of the cards a player has drawn and counts only bets of 0.10 USD or more towards it. The collection does not change the payout and is not part of this audit.
- A bet record shows the loss in the payout field when the total multiplier is below 1: a bet of 0.01 at 0.78× is listed with −0.0022. The balance moved by −0.0022, so the payout was 0.0078.
- The card ranges on Stake's calculation page scroll in a small frame. Its start and its end are on screenshots, and all 240 rows are read from the text of the page into `04-rtp-payouts/payouts.json`.

## Open

- Coverage of the cards. The session showed 75 cards with 11 of the 26 multipliers, the highest being 12×. No card above 12× came up. For them the precision test covers the ranges on Stake's calculation page, not in the live game.
