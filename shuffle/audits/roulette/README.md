# Shuffle Roulette

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 15 bets.

## The Game

The player places one or more bets on a European roulette table and spins. The wheel has 37 pockets, 0 to 36. A bet wins when the pocket is one of the pockets it covers, and it pays 36 divided by the number of pockets covered, stake included: 36× for a single number, 18× for a split, 12× for a street, 9× for a corner, 6× for a six line, 3× for a dozen or a column and 2× for red, black, even, odd, low and high. Zero is covered by its own straight bet only. Every bet of a round is settled on its own against the same pocket.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. `float = b0/256 + b1/256² + b2/256³ + b3/256⁴` from the first four bytes of the digest
3. `pocket = floor(float × 37)`

The first bet after a rotation has nonce 1. Code: [roulette.mjs](../../provably-fair/roulette.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Roulette". The byte and float steps are in "Implementation".

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 22 reference cases, the bet history, the table after every spin, the bet record of each of the 15 bets, Shuffle's verifier for the first and the last bet, for seed 123 and for the precision test | Passed: all 15 pockets reproduce, the raw HMAC value Shuffle's server sends with every bet is the digest our code computes, Shuffle's verifier marks the same pockets, and the precision test shows that all four bytes are used. Two standard screenshots do not apply, because Shuffle's verifier shows no calculation steps |
| 03-game-logic | A chip of 0.1 on a single number, on red and on a corner, the description under the game with Shuffle's table of bet types and payouts | Passed: the six winning bets of the session paid 2×, 3× and 9×, which is 36 divided by the pockets covered. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | Payout rule, exact RTP of all 151 bets of the layout over all 2³² inputs | Passed: RTP 97.2973 % for every bet |
| 05-simulation | 10,000,000 simulated spins | Passed: one chi-squared test of all 37 pockets against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 14 standard screenshots and 53 extras, all 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-20 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/roulette/02-rng/verify.mjs
node shuffle/audits/roulette/04-rtp-payouts/rtp.mjs
node shuffle/audits/roulette/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/roulette/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-22

- Client seed `fgroulette20261122620n`, set before the first bet. Server seed hash before play: `0ab82439…85ab`.
- 15 spins with a total stake of 0.01 USDT each, nonces 1 to 15: a single number, red, black, even, odd, low, high, two dozens, two columns, a split, a corner, a street, and one spin with two bets at once (red and the zero). 6 spins won, 9 lost.
- Revealed server seed after the rotation: `df90c9cd…0d54`. Its SHA-256 is the hash shown before play. The next hash shown before play, `076a5610…f03e`, became the active hash after the rotation.
- Every spin reproduces: the pocket, the multiplier and the payout of all 15.
- With every bet Shuffle's server sends the raw result of the HMAC. For all 15 bets it is the digest our code computes from the revealed seed, the client seed and the nonce.
- Shuffle's verifier marks the same pocket as our code for the first bet, the last bet, seed 123 and the precision test.
- The account balance moved by the payout minus the stake after every spin.

## Notes

- The zero loses every bet except its own straight bet: bet 2 was on red, the pocket was 0, and the bet lost.
- Bet 15 held two bets, 0.005 on red and 0.005 on the zero. The pocket was 26, which is black, and both lost. A round in which only one of several bets wins was not played.
- Shuffle's verifier shows the result for a game, a client seed, a server seed and a nonce. It does not show the bytes or the float, so the two standard screenshots of the calculation steps do not apply. The raw HMAC value in the server's answer to every bet takes their place.
- The answer of Shuffle's server to a bet can be read in the network tab of the browser's developer tools.
- The chips have fixed values: the chip marked 1M is 0.01 USDT, 100K is 0.001 USDT.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.

## Open

- A winning straight bet, split, street and six line. The session won on black, odd, a dozen, two columns and a corner. The other types rest on the rule that every bet pays 36 divided by the number of pockets it covers.
- A round with more than one bet in which one bet wins, to confirm on a bet record that every bet is paid on its own.
- Whether bets that combine 0 with 1, 2 and 3 exist and what they pay. They are not counted in `04-rtp-payouts/payouts.json`.
