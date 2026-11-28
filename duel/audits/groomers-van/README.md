# Duel Groomer's Van

Status: audited. The commitment, every grid and tumble, every win, the payouts and the rakeback are checked on a session of 15 spins, and a bought bonus with all 10 free spins is checked against Duel's record. The rules of the free spins are confirmed by it, and the base game and the bonus are simulated with fixed seeds.

## The Game

A slot with 6 reels and 5 rows. A symbol pays when it appears 8 or more times anywhere on the grid; the winning symbols are removed, the others fall down and new symbols fill the gaps (a tumble), until no symbol pays. Wilds count for every symbol. 3 to 6 bonus symbols start 8 to 14 free spins, in which multiplier symbols of 2× to 250× can land. The bonus can be bought for 125 times the stake. The lowest stake is 0.20 USD. The game states an RTP of 100 % for the base game and the bonus game and a maximum win of 5,000×.

## How a Result Is Computed

1. `outcome = first 4 bytes of HMAC-SHA256(key = serverSeed read as hex bytes, message = "<clientSeed as the hex of its UTF-8 bytes>:<nonce>")`, a 32-bit number. The whole spin follows from it.
2. For round r and tumble t a 32-bit seed is mixed from the outcome, r and t, and starts a PCG32 generator. Round 0 is the paid spin. The free spins of a bonus are rounds 0, 1, 2 and so on of the same outcome, drawn with the weights of the bonus game, so free spin 1 and the paid spin share round 0 but not the weights.
3. The generator fills the grid reel by reel, top to bottom: each symbol is a pick by the weights of that reel, with rejection sampling. The weights differ per reel and per game mode and are in Duel's slot config. In the bonus game a value is then drawn for each multiplier symbol.
4. Tumble: the symbols of every winning cluster and the wilds are removed, the rest fall down, and the empty places at the top of each reel take the symbols at the same places of a new full grid for the next tumble index.
5. A win pays the stake times the pay table multiplier for the symbol and its count (8, 9, 10, 11, 12 or more), the bonus symbol 3×, 5× or 100× for 4, 5 or 6 and more, summed over all tumbles, not rounded.
6. Free spins: 3, 4, 5 or 6 bonus symbols at the end of a paid spin give 8, 10, 12 or 14 free spins; a bought bonus gives 10 and pays the 4 bonus symbols of its trigger spin, 3×. In a free spin each multiplier symbol gets a value from 2× to 250× by the weights of the config, drawn after the symbols of its grid. Multiplier symbols do not tumble away. When a free spin has a cluster win, the sum of its cluster wins over all tumbles is multiplied by the sum of the multiplier symbols on its final grid; without a cluster win they pay nothing. A free spin that ends with 3 to 6 bonus symbols adds 3, 5, 8 or 10 free spins, at most 3 times (from the config; not seen in play). The total is capped at 5,000× the stake.

Code: [groomers-van.mjs](../../provably-fair/groomers-van.mjs), with `freeSpin` and `bonusGame` for step 6. Specification: [Duel's verifier code](../../docs/provably-fair-2026-11-24.md), section "Groomer's Van", for steps 1 to 3; its comment "For bonus: roundIndex = 0,1,2... per free spin" matches the played bonus. Step 6 is read from the config and confirmed by the bonus of session 2. Step 4 is described on Duel's verifier page ("Empty spaces at the top of the grid are filled from matching positions in the new grid"). The weights are in `04-rtp-payouts/slot-config.json`, the pay table, read from the game's Symbols tab, in `04-rtp-payouts/pay-table.json`.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hashes before play (session 2), after play and after the rotation of both sessions, and the revealed seeds | Passed: the SHA-256 of each revealed seed's bytes is the hash shown before the first spin of its session (for session 1 on the Blackjack screenshot taken at the rotation before), and the next hash of session 2 became the active hash after its rotation |
| 02-rng | The server's answer to each spin of session 1 and to the bonus, the reels after each spin, the record and the Verify tab of each spin, the Verify tab of every free spin of the bonus, Duel's verifier for the first and the last spin of session 1 | Passed: all 21 grids of session 1, the 24 grids and tumbles of the 10 free spins with every multiplier value, and the 2 grids of the further spin reproduce symbol for symbol. The trigger grid of the bought bonus does not follow from the published code, see finding 3 |
| 03-game-logic | The rules and the pay table of the base game and the bonus game, the game in a private window, the bonus price at 2.00 and 0.20 and the buy dialog | Passed: the multiplier chances the bonus tab shows are the weights of the config; the bonus costs 125 times the stake and gives 10 free spins |
| 04-rtp-payouts | Slot config, pay table, the simulated RTP | Simulated, not exact: 1,000,000 bought bonuses return 99.73 % ± 0.28 of the price, the base game with its natural bonus 100.31 % ± 1.33 |
| 05-simulation | 1,000,000 paid spins and 1,000,000 bought bonuses, seeded | Passed: the bonus symbols of the first grid follow the exact chances of the weights (chi-squared), result in `simulation.json` |
| 06-production | One spin record with a gain and one with a loss, the records of the bonus and the further spin | Passed |
| 07-evidence | Index of every screenshot and the checks it supports | All 2880×1620. Seven do not apply |
| 09-history | Log of this audit | Started 2026-11-25, bonus 2026-11-27 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of this repository:

- `node duel/audits/groomers-van/02-rng/verify.mjs` checks the commitments, every grid, tumble and win of session 1, and the bought bonus and further spin of session 2
- `node duel/audits/groomers-van/05-simulation/simulate.mjs [base spins] [bought bonuses]` (default 1,000,000 each, fixed seeds) runs the simulations and writes `05-simulation/simulation.json` and the simulated RTP in `04-rtp-payouts/enumeration.json`. There is no exact RTP script, because the slot is too large to enumerate. With an argument it only prints the result

`node duel/audits/groomers-van/run.mjs` runs both in order and fails if one fails.

## The Session of 2026-11-25

- 15 spins at the lowest stake of 0.20 USD, taken as 0.2002723704 USDT each, nonces 0 to 14, on the client seed `fgblackjack20261125orqn`. Server seed hash before play: `86d1f540…f36d`. Revealed after the rotation: `6827ce1f…4d0f`.
- Six spins won: 0.6×, 0.6×, 0.5×, 1.2×, 0.6× and 1×, each one cluster of 8 or 9 symbols, followed by one tumble without a win. Nine spins won nothing. No bonus.
- Every grid of every round reproduces from the seeds, and every win is the pay table multiplier for the symbol and its count.
- Each payout was the multiplier times the stake in USDT, to ten decimals.
- The Zero Edge rakeback pool did not change over the 15 spins. Every answer of the server carries an `edge_multiplier` of 1.

## The Session of 2026-11-27: a Bought Bonus

- Client seed `fggroomersvan202611276vu7`, server seed hash before play `f9fc9e34…672b`, nonces 0 and 1. Revealed after the rotation: `61d4f2f2…42fe`. The next hash shown before play, `90d940c2…69d3`, became the active hash after the rotation.
- Bet 16, nonce 0: one bonus bought for 25.00 at the lowest stake of 0.20, 125 times the stake. The trigger spin showed 4 bonus symbols, which paid 0.60 (3×), and gave 10 free spins.
- The 10 free spins are round index 0 to 9 of the outcome of nonce 0. Their multipliers, as Duel's record shows them and as our code computes them: 0.60, 0.40, 15.60, 22.80, 12.60, 0.00, 11.00, 26.40, 4.50 and 13.20 times the stake. Free spin 3, for example, won 0.6× with clusters and had multiplier symbols of 26× in total on its final grid: 15.6×. Free spin 6 had 37× in multipliers but no cluster win and paid nothing. No free spin ended with 3 or more bonus symbols, so there was no retrigger.
- Total: 3 + 107.1 = 110.1 times the stake, 22.02, which the record shows with a multiplier of 0.88× on the 25.00 paid.
- Bet 17, nonce 1: a further spin at 0.20, which won 0.5× (one cluster of 8) and paid 0.10. Its grids reproduce.
- Every one of the 24 grids and tumbles of the free spins, with the value of every multiplier symbol, is the one our code computes, and the two free spins whose answers the server sent (1 and 9) agree with the record.

## Findings

1. **The base game and the free spins are exactly as the code, the config and the pay table say.** 21 grids of session 1, all 24 grids and tumbles of the bought bonus with every multiplier value, and the further spin reproduce, and Duel's verifier confirms the grids. The bonus settled the rules the first audit had to assume: free spins start at round index 0, multiplier symbols stay on the grid, and their sum multiplies the cluster wins of the free spin only when it has one.
2. **The stated 100 % is consistent with the simulation, for the bought bonus and for the base game.** 1,000,000 bought bonuses, seeded so that every rerun gives the same numbers, return 99.73 % of the price with a 95 % interval of ± 0.28 points (99.45 % to 100.01 %). The base game returns 56.26 % from its own wins; with the natural bonus (3 or more bonus symbols in about 1 of 225 spins) it returns 100.31 % ± 1.33. The earlier unseeded runs of 102.5 % and 98.4 % rested on a free spin model with the round index off by one and are replaced. There is no exact figure: the bonus is too large to enumerate.
3. **The trigger spin of a bought bonus does not follow from the published code.** Its grid, with exactly 4 bonus symbols, is not the grid the verifier code computes for nonce 0, round 0, tumble 0, and the record's Verify tab shows only the 10 free spins. The trigger spin always pays 3× (the config's `buy_awards_scatter_payout`), so it fixes 3 of the 124.7 stakes a bought bonus returns on average; the free spins, which decide the rest, are fully verifiable.
4. **The pay table is only in the game's Symbols tab.** Neither the verifier nor the slot config of the API has it.
5. **The whole spin follows from 32 bits.** There are 2³² different spins, free spins included. That is far more than any player can reach, but fewer than the 256 bits of the seeds.
6. **The stake is fixed in USDT, its USD value moves.** The answers give 0.200006, 0.200004 and 0.199994 USD for the same 0.2002723704 USDT.
7. **The config can add an edge to large stakes.** Its scaling edge table starts at 0.0001 for stakes up to 9.07 and rises to 0.0116 near 1,000. At 0.20 USD the answers show no edge.

## Notes

- Retriggers and bonus symbols inside a free spin were not seen in play. The code follows the config: 3 to 6 bonus symbols at the end of a free spin add 3, 5, 8 or 10 free spins, at most 3 times. Whether 4 or more bonus symbols also pay inside a free spin is not known; if they paid 3×, 5× or 100× there, a bought bonus would return about 0.002 % more.
- The maximum win of 5,000× capped 1 of the 1,000,000 simulated bought bonuses.

## Open

- An exact RTP of the bonus instead of a simulation.
- A retrigger in play, to confirm the retrigger rule of the config.
