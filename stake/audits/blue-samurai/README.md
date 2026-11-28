# Stake Blue Samurai

Status: audited. The commitment, the random numbers, the chances of the symbols, the lines, the payouts, three bonus rounds, one special game and the simulation are checked on one session of 134 bets. The exact RTP depends on one rule the session did not show.

## The Game

A slot with five reels: the first and the fifth show three symbols, the three in the middle four. All 40 lines are played on every spin, and the only setting is the bet amount. A line pays for equal symbols from the left reel on. The wild stands for every symbol except the scatter. Three or more scatters, which only come on the middle reels, give ten bonus rounds with a higher pay table. Three samurais on the first or on the fifth reel start the special game: five rounds on the middle reels in which every samurai stays in place, paid by the number of samurais at the end.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round of the stream, starting at 0
2. Every four bytes make one float: `b0/256 + b1/256² + b2/256³ + b3/256⁴`. A regular or a bonus round uses 18 floats, one per position, from the left reel to the right and from top to bottom in a reel. A special round uses 12, for the three middle reels.
3. The symbol of a position follows from its float by fixed chances. The chances are added up in a fixed order, and the symbol is the first whose running total is larger than the float. The two outer reels have other chances than the three middle reels.
4. Every line pays by the pay table of the round for its symbols from the left, as a multiple of the whole bet.
5. The rounds of a bet use the floats one after the other: a round starts where the round before it ended.
6. In a special round a position that already holds a samurai does not use its float.

The first bet after a rotation has nonce 1. Code: [blue-samurai.mjs](../../provably-fair/blue-samurai.mjs). Specification: [Stake's documentation](../../docs/provably-fair-2026-11-20.md), section "Blue Samurai". The documentation describes the 18 and the 12 floats and says that every symbol has a fixed chance. It gives no chances, no pay table and no lines. The chances are read from the symbol lookup on Stake's calculation page, and the rules, the pay tables and the lines from the game, under Game Info.

## The Chances of the Symbols

| Symbol | First and fifth reel | Second, third and fourth reel |
|---|---|---|
| s1 | 7.5 % | 9 % |
| s2 | 7.5 % | 9 % |
| s3 | 8 % | 7 % |
| s4 | 8 % | 6 % |
| s5 | 8 % | 9 % |
| s6 | 8 % | 8 % |
| s7 | 8 % | 8 % |
| s8 | 8 % | 6.5 % |
| s9 | 15 % | 15 % |
| Samurai | 17 % | 12 % |
| Scatter | none | 4 % |
| Wild | 5 % | 6.5 % |

The names are the ones Stake's calculation page and pay table use. The order of the table is the order in which the chances are added up.

## The Pay Tables

Multiples of the whole bet for equal symbols from the left reel on.

| Symbol | Regular: 4 | Regular: 5 | Bonus: 3 | Bonus: 4 | Bonus: 5 |
|---|---|---|---|---|---|
| s1, s2 | 1.5 | 3 | 1 | 2 | 8 |
| s3, s4 | 1.5 | 4 | 1.5 | 3 | 10 |
| s5, s6, s7 | 2 | 4 | 2 | 4 | 12 |
| s8, s9 | 1.5 | 3 | 1.5 | 3 | 10 |
| Wild | 2.5 | 12.5 | 5 | 10 | 20 |

The samurai pays 0.5, 1 and 1.5 for three, four and five in a regular round, and 0.5, 2 and 4 in a bonus round. The special game pays 1, 1.5, 2, 2.5, 5, 8, 12, 16, 30, 100, 250 and 500 for one to twelve samurais.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 141 reference cases, the bet history, the account's bet list with all 134 bets, the reels after 24 bets, their bet records with every round of the bonus rounds and of the special game, Stake's verifier with its calculation for seven rounds, the precision test | Passed: every symbol of all 169 rounds reproduces from the seed, Stake's own calculation shows the same bytes and the same floats as our code, and the precision test shows that all four bytes are used |
| 03-game-logic | The game as it opens in a private window, the rules, the three pay tables and the 40 lines from Game Info, Stake's symbol lookup on both sides of every border between two symbols, Stake's description | Passed: the chances, the lines and the pay tables in the code are the ones Stake shows, and every winning line of the session with its symbol and its multiplier follows from the code. Three standard screenshots do not apply, because the game has no settings |
| 04-rtp-payouts | The chances, the lines, the pay tables, the wins of the session and the exact RTP | Computed: 96.9235 % if a bonus round can start the special game, 95.7958 % if not |
| 05-simulation | 10,000,000 simulated bets with all their rounds | Passed: one chi-squared test of the symbol of each of the 18 positions against its exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | Done: 13 standard screenshots and 199 extras, all 2880×1620. Three standard screenshots do not apply |
| 09-history | Log of this audit | Started 2026-11-22 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node 20 or newer and no packages to install:

```
node stake/audits/blue-samurai/02-rng/verify.mjs
node stake/audits/blue-samurai/04-rtp-payouts/rtp.mjs
node stake/audits/blue-samurai/05-simulation/simulate.mjs
```

- `02-rng/verify.mjs` checks the commitment and recomputes every bet on file. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes its result files next to it.
- `05-simulation/simulate.mjs` runs the simulation, writes `simulation.json` and draws the charts. With a number of rounds as an argument it only prints the result.

`node stake/audits/blue-samurai/run.mjs` runs them in order.

## The Session of 2026-11-22

- Client seed `fgbluesamurai20261122q6pg`, set before the first bet. Server seed hash before play: `76d8bf8e…566a`.
- 134 bets, nonces 1 to 134: bets 1 to 55 of 0.01 USDT, bets 56 to 134 of 0.001 USDT. The session went on until every kind of round had come up. 32 bets paid the stake or more, 1 paid less and 101 paid nothing.
- Bets 55, 106 and 127 landed three scatters and played ten bonus rounds each, for 11.5, 24.5 and 16 times the stake in total.
- Bet 134 showed three samurais on the fifth reel and played the special game: five samurais after five rounds, 5 times the stake.
- Revealed server seed after the rotation: `bef6bbe2…59a3`. Its SHA-256 is the hash shown before play. The next hash shown before play, `8f9ca2be…ee26`, became the active hash after the rotation.
- Every bet reproduces. For all 169 rounds (134 regular, 30 bonus, 5 special) our code gives the symbols Stake's server returned for every position, the same winning lines with the same symbol and the same multiplier, and the same payout.
- For seven rounds Stake's calculation page shows the same bytes and the same floats as our code: the first and the last bet, a bonus round, two special rounds, seed 123 and the precision test.
- The account balance moved by the payout minus the stake after every bet.

The answer of Stake's server to a bet lists the kind of every round, the symbols on the board and every winning line with its symbol and its multiplier. It can be read in the network tab of the browser's developer tools. The reference cases hold these values next to what the bet list and the bet records show. Bets 1 to 20 and the four bets with extra rounds have a screenshot of the reels and of their bet record. The other 110 bets are documented by the account's bet list, which shows the amount, the multiplier, the payout and the bet ID of every bet.

## Findings

1. **Stake does not publish the chances of the symbols, but its calculation page gives them away.** The page has a lookup that names the symbol for any float on either kind of reel. Looked up just below and at each presumed border, it confirms the 23 chances of this audit at all 21 borders. With these chances our code names the symbol Stake's server returned for all 2,952 positions of the regular and bonus rounds of the session.
2. **Most of the return comes from rare rounds.** The lines of a regular round return 55.57 % of the bet. The bonus rounds add 30.84 %, the special game after a regular round 9.38 % and after a bonus round 1.13 %. Three or more scatters come once in 93 spins, three samurais on an outer reel once in 102. Only 21 % of the regular rounds pay anything: a regular round pays for four or five of a kind, and only the samurai pays for three.
3. **A bet with extra rounds is one bet with one nonce.** After the regular round the game shows a button to enter the bonus or the special game. All further rounds are then computed at once from the same seed pair and nonce, and they use the floats that follow those of the round before. Stake's calculation page takes the round and the number of special rounds before it and shows the same floats.
4. **The special game is twelve independent positions with five chances each.** A position of the middle reels shows a samurai with a chance of 12 % per round and keeps it. After five rounds it holds one with a chance of 47.2 %. The game pays 9.57 times the bet on average. Twelve samurais pay 500 times the bet and come once in 8,100 special games.
5. **The pay table counts in whole bets, also in a regular round.** Rule 2 of the game says that all wins are multiplied by the bet per line, and only those of bonus rounds and of the special game by the total bet. The numbers of the pay table are multiples of the whole bet in every kind of round: three samurais on a line paid 0.5 times the bet in the regular round of bet 1, on three lines together 1.5 times.
6. **Stake computes Blue Samurai with the full precision it documents.** The documentation says four bytes make one random number. For server seed `fairgambling`, client seed `bluesamuraitest` and nonce 2468340, the four bytes make the first float 0.95000003, a wild on the first reel. The first three bytes alone would make it 0.94999999, a samurai. Stake's calculation page shows the wild.

## Notes

- Stake's lookup adds the chances up as floating point numbers. It names s6 for exactly 0.47 on an outer reel and for exactly 0.48 on a middle reel, and the samurai for exactly 0.95 on an outer reel, because the running totals are 0.47000000000000003, 0.48000000000000004 and 0.9500000000000001. No float made of four bytes lies between these numbers and the totals, so no result depends on it. Our code adds the chances the same way.
- A bet record shows the loss in the payout field when the bet pays nothing: a lost bet of 0.01 is listed with −0.01.
- For a special round the bet record shows what the round added to the payout of the special game: 1, 1, 0.5, 0 and 2.5 for the five rounds of bet 134, which ended at 5.
- Three screenshots show the record of a bet of another player from the game's public list of big wins. It has 30 bonus rounds in one bet, and two of its bonus rounds have three or more scatters. This is the evidence that scatters in a bonus round add ten more bonus rounds, which the session did not show.
- The stake was lowered from 0.01 to 0.001 after bet 55, because the special game had not come up yet.

## Open

- Whether a bonus round can start the special game: with it the game returns 96.9235 %, without it 95.7958 %.
- Whether the special game starts with an empty board when the round that won it had samurais on the middle reels. The round of bet 134 had none. The audit assumes an empty board: if those samurais counted, the RTP would be above 100 %.
- More bonus rounds won inside a bonus round, and the cap of 180. Both are stated in the rules, and the first is shown by a public bet record.
