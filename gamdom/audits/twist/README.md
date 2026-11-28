# Gamdom Twist

Status: audited. The commitment, the symbols, the states, the multipliers and the simulation are checked on one session of 16 spins.

## The Game

Three circles, Planet, Moon and Sun, fill up spin by spin. Every spin is a bet of the stake and draws one of five symbols. A planet, moon or sun adds a segment to its circle, which raises the multiplier of the bank. A skull takes one segment off every circle. A star loses the stake of that spin and leaves the circles as they are. The player can cash out the whole bank or only the last scoring spin at any time. A full planet or moon circle pays its last multiplier at once and stays one segment back. A full sun circle starts a bonus of 100 to 500 times the stake and takes the sun's 205 out of the bank. The lowest stake is 0.01.

## How a Result Is Computed

1. `hex = HMAC-SHA512(key = serverSeed, message = "clientSeed-nonce")`, 128 hex characters
2. `value = (first 8 hex characters as an integer) mod 1,000,000`
3. The weights of the five symbols depend on the state of the circles: one row of 192 for every count of planet (0 to 3), sun (0 to 7) and moon (0 to 5) segments. The symbol is the first whose running sum of weights is above `value`, in the order planet, sun, moon, skull, star.
4. A bonus multiplier is `[100, 200, 300, 400, 500][(hex characters 9 to 16) mod 5]`.

Every spin has its own nonce. Code: [twist.mjs](../../provably-fair/twist.mjs). Specification: [Gamdom's sample code](../../docs/provably-fair-2026-11-24.md), "Sample Code", section "Twist", which also holds the 192 rows of weights.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first spin, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 19 reference cases, the bet history, the game after spin 16, the bet record of each spin, Gamdom's verifier for spins 1 and 14 and a third input | Passed: the symbol, the state of the circles and the multiplier of all 16 spins reproduce. Gamdom's verifier shows the same symbols and the same HMAC as our code |
| 03-game-logic | The game in a private window | Twist has no setting that changes its payouts. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | The rules, the expected return of one spin in each of the 192 states | Passed: 98.99 % to 99.02 % per spin in every state |
| 05-simulation | 10,000,000 simulated spins from the empty state | Passed: one chi-squared test of the five symbols against their weights, result in `simulation.json` |
| 06-production | A won and a lost session | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620 |
| 09-history | Log of this audit | Started 2026-11-24 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the repository root, with Node 20 or newer and no packages to install. Each step is its own script:

```
node gamdom/audits/twist/02-rng/verify.mjs
node gamdom/audits/twist/04-rtp-payouts/rtp.mjs
node gamdom/audits/twist/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the seed commitment and reproduces every bet of the session. It exits with 1 on any failure.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes the files in `04-rtp-payouts/`.
- `05-simulation/simulate.mjs` simulates rounds with real HMAC results and fresh random server seeds and writes `05-simulation/simulation.json` and the charts, 10,000,000 rounds by default. With a number given as an argument it only prints the result.

`node gamdom/audits/twist/run.mjs` runs all three in order. The seed pair of this audit is also in [seeds.csv](seeds.csv).

## The Session of 2026-11-24

- Client seed `fgtwist20261124rdym`, set before the first spin. Server seed hash before play: `be7c8f21…fa90`.
- 16 spins of 0.01 USDT, nonces 1 to 16, in 12 sessions of the game. Three cash outs: the whole bank of 10.5× after three planets, and the last spin twice (1.6× and 2.5×).
- Revealed server seed after the rotation: `bc4e387b…601d`. Its SHA-256 is the hash shown before play. The next hash shown before play, `f5407ea3…432a`, became the active hash after the rotation.
- Every spin reproduces from the state before it: the symbol, the new state and the multiplier the server sent.
- Gamdom's verifier takes the state before the spin as input and shows the same symbol and HMAC as our code for spin 1, spin 14 and a third input. It labels the fourth column of weights Skull, as Gamdom's code does. The third input is the revealed server seed of the session with client seed `fairgambling`, nonce 1 and the empty state (`02-rng/06-precision-test.png`).

## Findings

1. **The order of the last two columns of the weights is the one Gamdom's code names, not BC.GAME's.** Gamdom's sample code says its table is "byte-identical to BC.GAME's public verifier table" with skull and star swapped against BC.GAME's documentation. Spin 2 drew 537,491 in the empty state, which lies in the skull's share under Gamdom's order and in the star's under BC.GAME's. The server sent skull.
2. **A cash out is rounded to whole coins, here in the player's favour.** The bank of 10.5× at a stake of 15 coins is 157.5 coins and was paid as 158. The last spin of 2.5× was paid as 38 coins.
3. **The history shows one row per session, not per spin.** A session of three spins and a cash out appears as one bet of 0.01 with x10.53. The single spins are behind it in a session view.

## Notes

- Gamdom presents its originals as zero edge: the game pays 99 %, and Gamdom states the remaining 1 % is returned through rakeback and bonuses. This audit measures against 99 %. The weights of the 192 states are set so that one spin is worth 98.99 % to 99.02 % of its stake in every state: in the empty state each of planet, sun and moon adds 0.33 on average. Since the bank is only ever paid out, no way of cashing out can bring more than about 99 %. The description says "The Twist game runs at 100% RTP".

## Open

- A bonus from a full sun circle and a bounce of a full planet or moon circle; neither came up.
