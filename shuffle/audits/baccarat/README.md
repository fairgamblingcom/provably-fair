# Shuffle Baccarat

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 15 rounds. The payout table of the two bonus bets is confirmed for two of its rows only.

## The Game

Two hands are dealt, the player's and the banker's. The hand closer to 9 points wins. The better does not play a hand: the bets are on the outcome, and the cards are drawn by fixed rules. The main bets are Player (pays 1:1), Banker (0.95:1) and Tie (8:1). There are six side bets: Player Pair, Banker Pair, Either Pair, Perfect Pair, Player Bonus and Banker Bonus. Several bets can be placed on one round.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:0")`
2. Up to six floats, each from four bytes: `float = b0/256 + b1/256² + b2/256³ + b3/256⁴`
3. `card = floor(float × 52)`: the four twos, the four threes, up to the four aces. The deck is unlimited, so a card can come again.
4. The cards go to the player, the banker, the player, the banker. A third card for the player is the fifth float. A third card for the banker is the next float after that, the fifth if the player did not draw.
5. The usual third-card rules decide who draws: nobody after a natural 8 or 9, the player on 0 to 5, the banker by its total and the player's third card.

The first round after a rotation has nonce 1. Code: [baccarat.mjs](../../provably-fair/baccarat.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Baccarat". The byte and float steps are in "Implementation". The documentation gives steps 1 to 4 and names "standard Baccarat drawing rules" for step 5. The payouts are on the table of the game.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the table after every round, the bet record of each of the 15 rounds, Shuffle's verifier for the first and the last round, for seed 123 and for the precision test | Passed: all 15 rounds reproduce. Shuffle's server sends the cards and the points of both hands with every bet, and all of them are the ones our code computes. Shuffle's verifier shows the same cards, and the precision test shows that all four bytes are used. Two standard screenshots do not apply, because Shuffle's verifier shows no calculation steps |
| 03-game-logic | A chip of 0.1 on Banker, on Player Bonus and on Tie, the description under the game and its table of the bets | Passed for the bets with a fixed payout: every bet of the session paid what the table names. The game as it opens in a private window is on `01-default.png`. Open: the table of the bonus bets |
| 04-rtp-payouts | The payout rules, the exact chance of the three outcomes and the exact RTP of all nine bets for an unlimited deck | Computed: RTP 85.88 % to 99.04 %, by bet |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the cards at the six places against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 14 standard screenshots and 53 extras, all 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-23 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/baccarat/02-rng/verify.mjs
node shuffle/audits/baccarat/04-rtp-payouts/rtp.mjs
node shuffle/audits/baccarat/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/baccarat/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-23

- Client seed `fgbaccarat20261123x5pg`, set before the first bet. Server seed hash before play: `45331f6d…8bd4`.
- 15 rounds, nonces 1 to 15, with a total stake of 0.01 USDT each and 0.015 in the last: bets on Player, Banker and Tie alone, each side bet once together with a main bet, and one round with Player, Banker and Tie at once. The banker won 9 rounds, the player 3, and 3 were ties.
- Revealed server seed after the rotation: `457ce59d…78ea`. Its SHA-256 is the hash shown before play. The next hash shown before play, `87179b2f…04cc`, became the active hash after the rotation.
- Every round reproduces: the cards of both hands, including the third cards, the points, the outcome and the payout of every bet.
- Paid as the table says: Banker 0.95:1 (bets 2, 5, 8, 10, 12), Tie 8:1 (bet 6), Banker Pair 11:1 (bet 8, two tens), a tie returning the stake on Player and on Banker (bets 1 and 14), Player 1:1 (bets 9, 11 and 15).
- Shuffle's verifier shows the same cards as our code for the first round, the last round, seed 123 and the precision test.
- The account balance moved by the payout minus the stake after every round.

## Notes

- Every bet of a round is settled on its own stake. The multiplier of the round is the total payout divided by the total stake: bet 15 staked 0.005 each on Player, Banker and Tie, the player won, and the round paid 0.01 on 0.015.
- The suit never changes a payout. A perfect pair is the same card twice.
- Shuffle's verifier shows 52 cards in the order of the floats for a game, a client seed, a server seed and a nonce. It does not deal them into hands and shows neither the bytes nor the floats, so the two standard screenshots of the calculation steps do not apply. The cards in the server's answer to every bet take their place.
- The answers of Shuffle's server can be read in the network tab of the browser's developer tools.
- The screenshot `03-game-logic/04d-description-payouts.png` has a notice of the site at its lower edge, "A new version of Shuffle is available". It covers no part of the table.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.
- Before the session the seed pair was rotated once more without a bet in between. The screenshot of the seeds before play was taken after that.

## Open

- The table of the bonus bets: wins without a natural by 4, 5, 7, 8 and 9 points, and a tie of two naturals.
- A winning Player Pair, Either Pair and Perfect Pair. Their payouts rest on the table of the game.
