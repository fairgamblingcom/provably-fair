# Shuffle Keno

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 15 bets.

## The Game

The board has the numbers 1 to 40. The player picks 1 to 10 of them and a risk (classic, low, medium or high), and the game draws 10 numbers. The bet pays the stake times a multiplier that depends on the risk, on how many numbers were picked and on how many of them were drawn. The highest multiplier is 1,000×, for 9 or 10 hits at low, medium or high risk.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, round 0 for the first eight floats and round 1 for the last two
2. Ten floats, each from four bytes: `float = b0/256 + b1/256² + b2/256³ + b3/256⁴`
3. `value = ceil(float × (40 − index))` for the draws with index 0 to 9
4. The value counts through the numbers that are not drawn yet: value 1 is the lowest of them. That number is drawn.
5. `multiplier = table[risk][picks][hits]`

The first bet after a rotation has nonce 1. Code: [keno.mjs](../../provably-fair/keno.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Keno". The byte and float steps are in "Implementation". The tables of step 5 are in [04-rtp-payouts/payouts.json](04-rtp-payouts/payouts.json), each with its screenshot.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the board after every bet, the bet record of each of the 15 bets, Shuffle's verifier for the first and the last bet, for seed 123 and for the precision test | Passed: all 15 draws reproduce. With every bet Shuffle's server sends the ten numbers in the order drawn, and all 150 are the ones our code computes, in the same order. Shuffle's verifier marks the same numbers, and the precision test shows that all four bytes are used. Two standard screenshots do not apply, because Shuffle's verifier shows no calculation steps |
| 03-game-logic | The board with its multipliers for all 40 combinations of risk and number of picks at a bet amount of 0.1, and the description under the game | Passed: the tables in the code are the ones on the screenshots, and every bet of the session paid the multiplier for its number of hits. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | The 40 multiplier tables, the chance of every number of hits and the RTP of every setting | Computed: RTP 98.6538 % to 99.0689 % |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the values of the ten draws against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 14 standard screenshots and 89 extras, all 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-22 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/keno/02-rng/verify.mjs
node shuffle/audits/keno/04-rtp-payouts/rtp.mjs
node shuffle/audits/keno/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`, and checks what the game states in `04-rtp-payouts/` against the rule. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/keno/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-22

- Client seed `fgkeno202611229kny`, set before the first bet. Server seed hash before play: `93a1cad5…9851`.
- 15 bets of 0.01 USDT, nonces 1 to 15, with 1 to 10 numbers picked and at all four risks. 5 bets paid more than the stake (1.1×, 1.4×, 1.55×, 2× and 3.96×), 1 paid less (0.7× for no hit with one number at low risk) and 9 paid nothing.
- Revealed server seed after the rotation: `ffa65e29…3972`. Its SHA-256 is the hash shown before play. The next hash shown before play, `438fb4b7…2dd4`, became the active hash after the rotation.
- Every bet reproduces: the ten numbers in the order drawn, the hits, the multiplier and the payout of all 15.
- Shuffle's verifier marks the same ten numbers as our code for the first bet, the last bet, seed 123 and the precision test.
- The account balance moved by the payout minus the stake after every bet.

## Notes

- Shuffle's 40 tables are the same as the tables of Stake's Keno.
- A float of exactly 0 gives the value 0, which is no number of the board. That is one float in 2³² per draw. What the game does then is not stated.
- The answer of Shuffle's server to a bet has a field `jackpot`. It was 0 for all 15 bets. Neither the game nor the documentation mentions a jackpot.
- Shuffle's verifier marks the ten numbers for a game, a client seed, a server seed and a nonce. It shows neither the order of the draw nor the bytes or the floats, so the two standard screenshots of the calculation steps do not apply. The numbers in the server's answer to every bet, in the order drawn, take their place.
- The answer of Shuffle's server to a bet can be read in the network tab of the browser's developer tools.
- The game writes multipliers of 100 and more with one decimal: 100.0x, 1,000.0x.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.
- Before the session the seed pair was rotated once more without a bet in between. The screenshot of the seeds before play was taken after that.

## Open

- The high multipliers. The session had at most 4 hits. Every multiplier above 3.96× rests on the tables shown under the board.
