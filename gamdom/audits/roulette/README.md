# Gamdom Roulette

Status: audited. The formula reproduces the rounds of the two bets of this audit and the rounds before them shown in the game, and the chain leads back to the value Gamdom published.

## The Game

All players bet on the same round, on red, black or green. The wheel lands on a number from 0 to 100: 0 is green and pays 100×, 1 to 50 are red and 51 to 100 black and pay 2×. The lowest stake is 0.01.

## How a Result Is Computed

1. Every round has a hash. The hash of a round is the SHA-256 of the hash of the round after it.
2. `seed = SHA-256` of the JSON text `["<round hash>","<salt>"]`, with the salt `00000000000000000000edc5e1ed1ff95db154803c98356e3856e8eb8c74fd2d`
3. `number = (first 13 hex characters of seed, 52 bits) mod 101`

Code: [roulette.mjs](../../provably-fair/roulette.mjs). Specification: [Gamdom's page and sample code](../../docs/provably-fair-2026-11-24.md), "How it works" and "Sample Code", section "Roulette".

## What Is on File

- Bet 1 of 2026-11-24, 14:56: 0.01 USDT on red in game 12,403,514. The formula gives 89, black; the bet was lost, and the game's list of last rolls shows black for that round (`02-rng/01b-bet-01.png`).
- Bet 2 of 2026-11-25, 11:52: 0.01 USDT on black in game 12,406,614. The formula gives 8, red; the bet was lost. The game's list of last rolls shows red for that round and the colours the formula gives for the eight rounds before it (`02-rng/01b-bet-02.png`). The hash of game 12,406,614 leads back to the hash of game 12,403,514 in 3,100 steps, one per game.
- The server sends the hash of every round over the WebSocket the moment it ends. From the hash of game 12,403,515 back to game 12,403,507, the formula gives black, black, red, red, black, red, black, red, black: the colours of the game's list for those nine rounds.
- Gamdom's page says "The SHA256 of the final hash for Roulette starting at game 12,332,529 is a3259bcf…fb9a". The hash of game 12,403,514 reaches that value in 70,986 steps. The rounds of this audit lie on the chain Gamdom published.

## Rerun

From the repository root, with Node 20 or newer and no packages to install. Each step is its own script:

```
node gamdom/audits/roulette/02-rng/verify.mjs
node gamdom/audits/roulette/04-rtp-payouts/rtp.mjs
```

- `02-rng/verify.mjs` reproduces every round on file from its hash and walks the chain back to the value Gamdom published. It exits with 1 on any failure.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `04-rtp-payouts/enumeration.json`.

`node gamdom/audits/roulette/run.mjs` runs both in order. The rounds of this audit are also in [seeds.csv](seeds.csv).

## Findings

1. **The bet record does not show the number.** It shows the stake, the payout and the hash of the round. The number follows from the hash with the formula above.
2. **The modulo bias the sample code warns of is negligible.** The code says "slightly biased because of modulo!". 2⁵² values modulo 101 give 97 numbers one value more than the other 4, a difference of one in 4.5 × 10¹³.

## Notes

- Gamdom presents its originals as zero edge: the game pays 99 %, and Gamdom states the remaining 1 % is returned through rakeback and bonuses. This audit measures against 99 %. 101 numbers with payouts of 2× on 50 of them and 100× on one give 100/101 = 99.01 % on every bet. The blog post on Zero Edge says "Now running at 100% RTP, Gamdom Roulette".

## Open

- More bets, placed over several days at times chosen at random, also on green.
- The progressive jackpot the game sends with every round (`jackpotCoins`) and how it is won.
