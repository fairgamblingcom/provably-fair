# Shuffle Floor is Lava

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 25 rounds.

## The Game

The board has 7 × 7 tiles. In every round a batch of tiles falls into the lava. Before the batch falls the player picks one tile to stand on. If that tile is in the batch, the round is lost. Otherwise the multiplier rises, and the player can cash out or pick again. When all rounds of a level are survived, the level is cleared and the next of three levels starts on a fresh board. The difficulty sets how many tiles fall in a round: 7 at easy (6 rounds per level, 7 tiles survive), 11 at medium (4 rounds, 5 survive), 23 at hard (2 rounds, 3 survive) and 48 at toxic (1 round, 1 survives).

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, rounds 0 to 18 for 147 floats
2. 147 floats, each from four bytes: `float = b0/256 + b1/256² + b2/256³ + b3/256⁴`
3. The floats draw the numbers 0 to 146 without replacement: `value = floor(float × numbers left)` picks among the numbers not drawn yet, counted from the lowest.
4. A number n is tile `n mod 49` of level `floor(n / 49)`. The order in which a level's tiles are drawn is the order in which they fall: the first batch is the first tiles of that order, and the last tiles survive the level.
5. `multiplier = 0.98 × 49^(levels cleared + 1) / (tiles left on the board × surviving tiles^levels cleared)`

All three boards are fixed when the bet is placed. The first round after a rotation has nonce 1. Code: [floor-is-lava.mjs](../../provably-fair/floor-is-lava.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Floor is Lava". The documentation gives steps 4 and 5 and says for step 3 that the numbers are drawn without replacement, without saying how. The way written here reproduces every round of the session.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 27 reference cases, the bet history, the game after every round survived and after every bet, the bet record of each of the 25 rounds, Shuffle's verifier for the first and the last round, for seed 123 and for the precision test | Passed: all 25 rounds reproduce. With every pick Shuffle's server sends the tiles that fell, in order, and at the end the tiles that survive the level. All of them are the ones our code computes, in the same order. Shuffle's verifier shows the same boards, and the precision test shows that all four bytes are used. Two standard screenshots do not apply, because Shuffle's verifier shows no calculation steps |
| 03-game-logic | The board at each of the four difficulties at a bet amount of 0.1 and the description under the game | Passed: every multiplier Shuffle sent and everything the game stated after a round follow from the formula. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | The rules, the chance, the multiplier and the RTP of all 39 points a player can cash out at | Passed: RTP 98 % at every difficulty, level and round |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the values of the first 16 draws against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 14 standard screenshots and 140 extras, all 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-23 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/floor-is-lava/02-rng/verify.mjs
node shuffle/audits/floor-is-lava/04-rtp-payouts/rtp.mjs
node shuffle/audits/floor-is-lava/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/floor-is-lava/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-23

- Client seed `fgfloorislava20261123754m`, set before the first bet. Server seed hash before play: `c688af42…7217`.
- 25 rounds of 0.01 USDT, nonces 1 to 25: 15 at easy, 4 at medium, 3 at hard and 3 at toxic, with 71 picks in all. 8 rounds were cashed out, at 1.2637× to 8.0033×, and 17 ended in the lava. Round 25 cleared level 1 at easy, survived the first round of level 2 and was cashed out there.
- Revealed server seed after the rotation: `e9cced26…116f`. Its SHA-256 is the hash shown before play. The next hash shown before play, `22e796a5…67de`, became the active hash after the rotation.
- Every round reproduces: the tiles that fell in every round, the tiles that survive the level, whether the pick was safe, the multiplier after every round and the payout.
- After every round survived the game states the amount to cash out, the current multiplier and the multiplier of the next jump. All of them follow from the formula, also across the change of level in round 25.
- Shuffle's verifier shows the same boards as our code for the first round, the last round on all three levels, seed 123 and the precision test.
- The balance the game showed before every bet and after every round fits the payouts.

## Notes

- A tile that has fallen cannot be picked again. Every tile that still stands has the same chance to fall next, so the choice of the tile does not change the chance.
- Staying on one tile is allowed: round 25 stood on tile 19 for all six rounds of level 1 and again in level 2.
- A round is one bet with one nonce, however many picks are made. The server's answers during the round name the tiles that fell so far. The tiles that survive the level come with the answer that ends the round, and the boards of levels that were not reached are not sent.
- The server marks the pick that clears a level with `LEVEL_COMPLETE`.
- Shuffle's verifier shows the board of each level for a game, a client seed, a server seed, a nonce and a difficulty. The number on a tile is its place in the order in which the tiles of that level fall, and the tiles that survive the level are green. It shows neither the bytes nor the floats, so the two standard screenshots of the calculation steps do not apply. The tiles in the server's answers take their place.
- The answers of Shuffle's server can be read in the network tab of the browser's developer tools.
- The session was planned with 15 rounds. 10 more were played at easy to reach a second level, which round 25 did.
- The server's answer to the first pick of round 1 is not on file on its own. The answer that ends the round lists it.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.
- Before the session the seed pair was rotated once more without a bet in between. The screenshot of the seeds before play was taken after that.

## Open

- A round that reaches level 3 or clears all three levels, and what the game does then.
- A survived round at toxic. All three rounds at toxic were lost on the first pick. A pick at toxic has a chance of 1 in 49.
