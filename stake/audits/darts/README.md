# Stake Darts

Status: audited. The commitment, the random numbers, the boards, the exact RTP and the simulation are checked on one session of 26 bets.

## The Game

One dart is thrown at a round board. The board has five zones from the centre outwards: a green bullseye, a blank zone, a low ring, a coloured ring and a second blank zone up to the edge. The coloured ring is cut into 18 sectors that are yellow, orange or red. Every zone has a multiplier, and the bet pays the bet amount times the multiplier of the zone the dart lands in. Every throw pays something: the blank zones pay 0.5×, 0.4×, 0.2× or 0.1× depending on the difficulty. The four difficulties differ in the size of the zones, in the colours of the sectors and in the multipliers.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. Two floats are used.
3. `rotation = float 1`: 0 is the top of the board, 0.5 the bottom, clockwise.
4. `distance = sqrt(float 2) / 2`: 0 is the centre, 0.5 the edge. The square root spreads the darts evenly over the area of the board.
5. The distance picks the zone. In the coloured ring the rotation picks the sector: `sector = floor(rotation × 18)`.

The first bet after a rotation has nonce 1. Code: [darts.mjs](../../provably-fair/darts.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Darts". The documentation gives the position of the dart and neither the zones nor the multipliers. Both are read from the game.

| Difficulty | Bullseye | Blank | Low ring | Coloured ring | Blank | Yellow, orange, red sectors |
|---|---|---|---|---|---|---|
| Easy | up to 0.0625, 8.5× | up to 0.275, 0.5× | up to 0.375, 0.8× | up to 0.45: 1.2×, 1.5×, 2.7× | 0.5× | 9, 5, 4 |
| Medium | up to 0.05, 16× | up to 0.225, 0.4× | up to 0.35, 0.6× | up to 0.4: 1.3×, 3.1×, 6× | 0.4× | 9, 5, 4 |
| Hard | up to 0.03, 63× | up to 0.2, 0.2× | up to 0.33, 0.5× | up to 0.375: 2.5×, 3.6×, 8.8× | 0.2× | 9, 6, 3 |
| Expert | up to 0.01, 500× | up to 0.25, 0.1× | up to 0.355, 0.5× | up to 0.375: 4.8×, 9.6×, 42× | 0.1× | 12, 4, 2 |

The numbers are distances from the centre. Which sector has which colour is in the code.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 28 reference cases, the bet history, the dart of 24 bets on the board right after the throw, the bet record of each of the 26 bets with its dart, Stake's verifier with its calculation for the first and the last bet, the precision test | Passed: the position of the dart and the multiplier of all 26 bets reproduce, Stake's own calculation shows the same bytes, the same floats and the same dart as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window and every payout of every difficulty with the chance the game states | Passed: all 24 stated chances are the areas of the zones in the code |
| 04-rtp-payouts | The boards, the exact chance of every zone and the exact RTP of every difficulty | Passed: RTP 97.9375 % to 98.0405 % |
| 05-simulation | 10,000,000 simulated throws | Passed: one chi-squared test of the sector and of the distance against their exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 16 standard screenshots and 105 extras, all 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-21 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/darts/02-rng/verify.mjs
node stake/audits/darts/04-rtp-payouts/rtp.mjs
node stake/audits/darts/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/darts/run.mjs` runs them in order.

## The Session of 2026-11-21

- Client seed `fgdarts202611211881`, set before the first bet. Server seed hash before play: `e054e519…c360`.
- 26 bets of 0.01 USDT, nonces 1 to 26: 8 on easy, 10 on medium, 4 on hard and 4 on expert. 6 bets paid more than the bet and 20 less. The first 20 bets followed the plan. Bets 21 to 26 were added on medium to see a dart in its coloured ring, which did not happen.
- Revealed server seed after the rotation: `bb4cd347…7702`. Its SHA-256 is the hash shown before play. The next hash shown before play, `d4c01681…6071`, became the active hash after the rotation.
- Every bet reproduces. The page that draws the dart carries its distance and its rotation with about 16 digits. For all 26 bets both values are the values our code computes from the seed, to 12 decimals, and the multiplier is the multiplier of the zone at that position.
- Three darts landed close to the border of a zone and confirm the radii: on medium at 0.2208 (blank, the low ring starts at 0.225), at 0.2269 (low ring) and at 0.4018 (blank, the coloured ring ends at 0.4).
- For the first and the last bet Stake's calculation page shows the same bytes and the same floats as our code and draws the dart at the same position.
- The account balance moved by the payout minus the bet after every bet. The balance is on every screenshot.

## Findings

1. **The RTP is about 98 %.** Exactly: 97.9375 % on easy, 98.0167 % on medium, 98.0405 % on hard and 97.9760 % on expert.
2. **The chances the game states are the areas of the zones.** The game states a chance for each of the 24 payouts. Each one is the exact chance of its zone: the area of the ring, and in the coloured ring the share of the sectors of that colour.
3. **Most throws pay less than the bet.** A dart lands on a multiplier above 1 with a chance of 26.31 % on easy, 16.00 % on medium, 13.05 % on hard and 5.88 % on expert. Every other throw returns 0.1× to 0.8× of the bet.
4. **Stake's documentation does not give the board.** It describes how the position of the dart is computed. The radii of the zones, the colours of the sectors and the multipliers can only be read from the game.
5. **Stake computes Darts with the full precision it documents.** In the live game the position of all 26 darts matches the four-byte floats to 12 decimals. Three bytes would differ from the eighth decimal on. On Stake's calculation page, for server seed `fairgambling`, client seed `dartstest` and nonce 99725, the four bytes give the rotation 0.498500013 and the page states 0.499. The first three bytes alone give 0.498499990, which would be stated as 0.498.
6. **The sectors are almost perfectly even.** 2³² is not a multiple of 18, so 4 of the 18 sectors are produced by 238,609,295 floats and the other 14 by 238,609,294.

## Notes

- A bet record shows the loss in the payout field when the multiplier is below 1: a bet of 0.01 at 0.6× is listed with −0.004. The balance moved by −0.004, so the payout was 0.006.
- The page stores the rotation of the dart anticlockwise from the right. The rotation of the documentation is 0.25 minus that value.

## Open

- Coverage of the zones. The session hit 12 of the 24 payouts: all six on easy, the two blank and low payouts on medium, three on hard and one on expert. No dart landed in the coloured ring on medium or expert, and the only bullseye was on easy. For those zones the multiplier is taken from the game's table and the position from the board drawing.
