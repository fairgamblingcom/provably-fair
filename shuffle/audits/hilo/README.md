# Shuffle Hilo

Status: audited. The commitment, the random numbers, the payouts and the simulation are checked on one session of 15 rounds.

## The Game

The game shows a card. The player places the bet and guesses whether the next card is higher or the same, or lower or the same. A correct guess raises the multiplier, and after any correct guess the player can cash out the stake times the current multiplier. A wrong guess ends the round and the stake is lost. The player can also skip a card, which draws the next one without a guess. The ace is the lowest card and the king the highest. On an ace the guesses are "higher" and "same", on a king "same" and "lower".

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, one round of 32 bytes for every eight cards
2. One float per card drawn, each from four bytes: `float = b0/256 + b1/256² + b2/256³ + b3/256⁴`
3. `card = floor(float × 52)`, an index into the 52 cards in the order of the documentation: the four twos, the four threes, up to the four aces. The deck is unlimited, so a card can come again.
4. A guess that wins on k of the 13 ranks multiplies the multiplier by 13 / k. The multiplier of a round starts at 0.99.

The start card of a round is not one of these cards: it is the last card of the round before. The first round after a rotation has nonce 1. Code: [hilo.mjs](../../provably-fair/hilo.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Hilo". The byte and float steps are in "Implementation". The documentation gives steps 1 to 3. Step 4 follows from the multipliers the game states and Shuffle's server sent.

## Evidence by Category

| Folder | Contains | Status |
|---|---|---|
| 01-commitment | The seed hash before play, after play and after the rotation, and the revealed seed | Passed: the revealed seed hashes to the hash shown before the first bet, and the next hash shown before play became the active hash after the rotation |
| 02-rng | 18 reference cases, the bet history, the start card before every bet, the game after every choice and after every round, the bet record of each of the 15 rounds, Shuffle's verifier for the first and the last round, for seed 123 and for the precision test | Passed: all 24 cards drawn in the 15 rounds are the ones our code computes, in the same order. Shuffle's verifier shows the same cards, and the precision test shows that all four bytes are used. Two standard screenshots do not apply, because Shuffle's verifier shows no calculation steps |
| 03-game-logic | The game on an ace, on a nine and on a king at a bet amount of 0.1, and the description under the game | Passed: every multiplier Shuffle sent and every chance and multiplier the game stated follow from the rule. The game as it opens in a private window is on `01-default.png` |
| 04-rtp-payouts | The payout rule, the chance and the multiplier of both guesses on each of the 13 ranks | Passed: RTP 99 % for every guess on every card |
| 05-simulation | 10,000,000 simulated rounds | Passed: one chi-squared test of the cards at eight places against the exact chances, result in `simulation.json` |
| 06-production | One winning and one losing bet record | Passed for both |
| 07-evidence | Index of every screenshot and the checks it supports | 14 standard screenshots and 80 extras, all 2880×1620. Two do not apply |
| 09-history | Log of this audit | Started 2026-11-23 |

## Simulation

![Running RTP of the simulation](05-simulation/simulation.svg)

![Deviation of every outcome from its expected count](05-simulation/outcome-deviation.svg)

The code that ran it is [05-simulation/simulate.mjs](05-simulation/simulate.mjs), the numbers are in [05-simulation/simulation.json](05-simulation/simulation.json).

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/hilo/02-rng/verify.mjs
node shuffle/audits/hilo/04-rtp-payouts/rtp.mjs
node shuffle/audits/hilo/05-simulation/simulate.mjs [rounds]
```

- `02-rng/verify.mjs` reproduces the seed commitment and every bet of the session from `02-rng/reference-cases.json`. It fails on any difference.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `enumeration.json` and `rtp-by-config.csv` next to it.
- `05-simulation/simulate.mjs` plays 10,000,000 rounds, tests them against the exact chances and writes `simulation.json` and the charts next to it. With a number of rounds as an argument it only prints the result.

`node shuffle/audits/hilo/run.mjs [rounds]` runs all three in order.

## The Session of 2026-11-23

- Client seed `fghilo20261123rdpj`, set before the first bet. Server seed hash before play: `0c192b7a…d76a`.
- 15 rounds of 0.01 USDT, nonces 1 to 15, with one to three choices each: 19 guesses and 5 skips. 4 rounds were cashed out, at 1.0725×, 1.17×, 1.859× and 3.8025×. 11 rounds ended on a wrong guess.
- Revealed server seed after the rotation: `4fd827d9…390c`. Its SHA-256 is the hash shown before play. The next hash shown before play, `0ce34fd7…d5fa`, became the active hash after the rotation.
- Every round reproduces: every card drawn, whether each guess was correct, the multiplier after every guess and the payout.
- After every choice the game states the amount to cash out and, for the card now shown, the chance and the multiplier of both guesses. All of them follow from the rule.
- Shuffle's verifier shows the same 52 cards as our code for the first round, the last round, seed 123 and the precision test.
- The balance the game showed before every bet and after every round fits the payouts.

## Notes

- A skip during a round uses up a card of the round: the next card is the next float.
- The bet record lists the start card and every card of the round with the multiplier after it, 1.00× after a skip before the first guess and 0.00× after a wrong guess.
- On an ace and on a king the two buttons have other names. Their chances, 92.31 % and 7.69 %, are on the screenshots `03-game-logic/02-lowest.png` and `03-highest.png`.
- Where the start card came from before the first round of this audit is not known. The page showed a four.
- Shuffle's verifier shows 52 cards for a game, a client seed, a server seed and a nonce. It shows neither the bytes nor the floats, so the two standard screenshots of the calculation steps do not apply. The cards in the server's answers take their place.
- The answers of Shuffle's server can be read in the network tab of the browser's developer tools.
- The bet record cuts the server seed off after 43 characters. The whole seed is the value of the field and is what the reference cases hold.
- Before the session the seed pair was rotated once more without a bet in between. The screenshot of the seeds before play was taken after that.

## Open

- How the start card reaches the server. The server's answer to the bet names the start card. Whether the page sends it or the server remembers it was not examined.
- A correct guess of "same" on an ace or a king, which pays 0.99 × 13 = 12.87 as a first guess, and a correct "higher" on an ace or "lower" on a king.
- The highest multiplier and the longest round the game allows.
