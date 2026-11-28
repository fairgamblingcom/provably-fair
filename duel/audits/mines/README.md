# Duel Mines

Status: audited. The commitment, the mines, the payouts and the simulation are checked on one session of 15 rounds.

## The Game

A board of 25 tiles hides 1 to 24 mines. The player opens tiles one by one and can cash out after any safe tile. A mine ends the round and the stake is lost. The lowest stake is 0.01.

## How a Result Is Computed

1. The 25 tiles are shuffled with Fisher-Yates from the last position down. Position i is swapped with `value mod (i + 1)`, where the value comes from `HMAC-SHA256(key = serverSeed read as hex bytes, message = "clientSeed:nonce:cursor")` with cursor `24 − i`, read in steps of 8 hex characters. A value that would favour some positions is skipped; when all eight of a digest are skipped, the cursor goes up by one.
2. The mines are the first `mines` positions of the shuffle.
3. A cash-out after k safe tiles pays `0.999 × C(25, k) / C(25 − mines, k)` times the stake, not rounded.

The first round after a rotation has nonce 0. Code: [mines.mjs](../../provably-fair/mines.mjs) and [shuffle.mjs](../../provably-fair/shuffle.mjs). Specification: [Duel's verifier code](../../docs/provably-fair-2026-11-24.md), section "Mines". Steps 1 and 2 are in that code. Step 3 follows from the balances the server sent and reproduces every cash-out of the session.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the SHA-256 of the revealed seed's bytes is the hash shown before the first round, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the board after rounds 1 and 15, the record and the Verify tab of each of the 15 rounds, Duel's verifier for the first and the last round and for 24 mines | Passed: the mines of all 15 rounds reproduce, and Duel's verifier shows the same boards. Two standard screenshots do not apply, because the verifier shows the result and its code on one screen |
| 03-game-logic | The game as it opens in a private window | Passed |
| 04-rtp-payouts | Payout rule, RTP of all 300 plans | Passed: 99.9 % for every plan before the rakeback |
| 05-simulation | 1,000,000 simulated boards with 3 mines | Passed: one chi-squared test of the mine positions, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-24 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of this repository:

- `node duel/audits/mines/02-rng/verify.mjs` checks every reference case: the commitment, each result and each payout
- `node duel/audits/mines/04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` in `04-rtp-payouts`
- `node duel/audits/mines/05-simulation/simulate.mjs [rounds]` (default 1,000,000 boards) runs the simulation and writes `05-simulation/simulation.json`. With an argument it only prints the result

`node duel/audits/mines/run.mjs` runs all three in order and fails if one fails.

## The Session of 2026-11-24

- Client seed `fgmines202611242bwg`, set before the first round. Server seed hash before play: `96436284…bd94`.
- 15 rounds of 0.01 USD, nonces 0 to 14, with 1 to 24 mines and 1 to 10 picks. 11 rounds were cashed out, 4 hit a mine.
- Revealed server seed after the rotation: `08ad6bd5…e027`. The SHA-256 of its bytes is the hash shown before play.
- Every round reproduces: the mines, which picks were safe, and for every cash-out after a recorded balance the payout, exactly `0.999` times the fair multiplier. A lost round sends no balance, so the payout after a loss is read over two or more stakes.
- Duel's verifier shows the same mines as our code for the first round, the last round and 24 mines.

## Findings

1. **Zero Edge holds, as a rakeback.** Every plan returns exactly 99.9 %: the game pays 0.999 times the fair multiplier. Duel's data lists Mines with "house_edge_percentage 0.1" under Zero Edge, and the rakeback pool takes 0.1 % of every wager, as in Dice and Limbo.
2. **The mines are drawn without bias.** The shuffle skips the values that would favour some positions, so every set of mines has the same chance. Stake, Shuffle and Gamdom leave a small bias here.
3. **The record shows the multiplier with two decimals and the payout as "~ $0.02".** A lost round shows no multiplier.

