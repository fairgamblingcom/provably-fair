# Shuffle Wheel

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 15 bets.

## The Game

The player picks the number of segments (10, 20, 30, 40 or 50) and a risk (low, medium or high) and spins. The wheel stops on one segment and pays the stake times the multiplier of that segment. At low risk 8 of every 10 segments pay 1.2× or 1.5×. At medium risk every second segment pays between 1.5× and 5×. At high risk only the last segment pays: 9.9× with 10 segments, 19.8× with 20, 29.7× with 30, 39.6× with 40 and 49.5× with 50.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. `float = b0/256 + b1/256² + b2/256³ + b3/256⁴` from the first four bytes of the digest
3. `segment = floor(float × segments)`
4. `multiplier = table[segments][risk][segment]`

The first bet after a rotation has nonce 1. Code: [wheel.mjs](../../provably-fair/wheel.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Wheel". The byte and float steps are in "Implementation". The documentation gives steps 1 to 3 and passes a `cursor` to step 1 without stating its value. The float of its own example is the one at cursor 0, which is round 0 of the message above. The tables of step 4 are in [04-rtp-payouts/payouts.json](04-rtp-payouts/payouts.json) with their source.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 22 reference cases, the bet history, the wheel after the spin for 14 of the 15 bets, the bet record of each of the 15 bets, Shuffle's verifier for the first and the last bet, for seed 123 and for the precision test | Passed: all 15 segments reproduce, the raw HMAC value Shuffle's server sends with every bet is the digest our code computes, Shuffle's verifier shows the same multipliers, and the precision test shows that all four bytes are used. Two standard screenshots do not apply, because Shuffle's verifier shows no calculation steps |
| 03-game-logic | Every multiplier of all 15 settings with the profit and the chance the game states, at a bet amount of 0.1, and the description under the game | Passed: the 51 multipliers and their chances are the ones of the tables in the code. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | The 15 multiplier tables, the chances the game states, exact RTP of all 15 configurations over all 2³² inputs | Passed: RTP 99.0000 % for every configuration. The game page states an edge of 1.00 % |
| 05-simulation | 10,000,000 simulated spins | Passed: one chi-squared test of all 150 segments of the five wheels against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 14 standard screenshots and 99 extras, all 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-20 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/wheel/02-rng/verify.mjs
node shuffle/audits/wheel/04-rtp-payouts/rtp.mjs
node shuffle/audits/wheel/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`, and checks what the game states in `04-rtp-payouts/` against the rule. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/wheel/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-22

- Client seed `fgwheel202611225qx0`, set before the first bet. Server seed hash before play: `d4d13530…3667`.
- 15 bets of 0.01 USDT, nonces 1 to 15, one at each of the 15 combinations of risk and segments. 7 bets won: 1.2× three times, 1.5× twice and 2× twice. 8 lost, among them all five bets at high risk.
- Revealed server seed after the rotation: `a6787771…5705`. Its SHA-256 is the hash shown before play. The next hash shown before play, `0246274f…2c0a`, became the active hash after the rotation.
- Every bet reproduces: the segment, the multiplier and the payout of all 15.
- With every bet Shuffle's server sends the raw result of the HMAC and the number of the segment. For all 15 bets they are the digest and the segment our code computes from the revealed seed, the client seed and the nonce.
- Shuffle's verifier shows the same multiplier as our code for the first bet (2×), the last bet (0×), seed 123 (0×) and the precision test (49.5×).
- The account balance moved by the payout minus the stake after every bet.

## Notes

- For the multiplier 0.00× the game states a profit of 0. A spin that stops there loses the stake.
- The screenshot of the wheel after bet 12 is missing. The bet record of bet 12 shows the same wheel, the setting and the result.
- Shuffle's verifier shows the result for a game, a client seed, a server seed, a nonce, a risk and a number of segments. It does not show the bytes or the float, so the two standard screenshots of the calculation steps do not apply. The raw HMAC value in the server's answer to every bet takes their place.
- The answer of Shuffle's server to a bet can be read in the network tab of the browser's developer tools.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.
- The number of segments is set with a slider. It has five positions, 10 to 50.

## Open

- A winning bet at high risk. The session lost all five. The last segment as the paying one rests on the precision test in Shuffle's verifier for 50 segments and on the tables for the other four wheels.
- The order of the multipliers within a table is confirmed for the 15 segments the session landed on and for the cases in Shuffle's verifier. The other segments rest on the tables read from Shuffle's client library on 2026-07-23 and on the counts the game states.
