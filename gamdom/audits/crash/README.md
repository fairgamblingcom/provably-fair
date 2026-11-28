# Gamdom Crash

Status: audited. The formula reproduces the three rounds with a bet of this audit, their hashes lie on one chain, and that chain leads back to the value Gamdom published.

## The Game

All players bet on the same round. A multiplier rises from 1.00× until it crashes. A player who cashes out before the crash, by hand or at a multiplier set before the round, is paid the stake times that multiplier. The lowest stake is 0.01.

## How a Result Is Computed

1. Every round has a hash. The hash of a round is the SHA-256 of the hash of the round after it, so the chain was fixed before the first round.
2. `digest = HMAC-SHA256(key = round hash, message = salt)`, with the salt `00000000000000000000edc5e1ed1ff95db154803c98356e3856e8eb8c74fd2d`
3. If the digest is divisible by 100, the round crashes at 1.00×.
4. Otherwise `h` = the first 13 hex characters (52 bits) of the digest, and `multiplier = floor(2⁵² / (2⁵² − h) × 100) / 100`

Code: [crash.mjs](../../provably-fair/crash.mjs). Specification: [Gamdom's page and sample code](../../docs/provably-fair-2026-11-24.md), "How it works" and "Sample Code", section "Crash".

## What Is on File

- Bet 1 of 2026-11-24, 14:51: 0.01 USDT with a cash-out at 2.00×, in game 12,210,764. The round crashed at 1.12×, the stake was lost. The formula gives 1.12 from the hash `91611388…a6bf`.
- Bet 2 of 2026-11-24, 14:54: 0.01 USDT with a cash-out at 2.00×, in game 12,210,770. The round reached 13.19×, the bet paid 0.02. The formula gives 13.19.
- Bet 3 of 2026-11-25, 11:49: 0.01 USDT with a cash-out at 2.00×, in game 12,213,326. The round reached 28.11×, the bet paid 0.02. The formula gives 28.11.
- The hash of game 12,210,770 leads back to the hash of game 12,210,764 in 6 steps of SHA-256, and the hash of game 12,213,326 to the hash of game 12,210,770 in 2,556 steps, one per game.
- Gamdom's page says "The SHA256 of the final hash for Crash starting at game 12,152,253 is 965d3f98…0533". The hash of game 12,210,764 reaches that value in 58,512 steps: 58,511 back to the hash of game 12,152,253 and one more. The rounds of this audit lie on the chain Gamdom published.
- The server sends the hash of every round over the WebSocket the moment the round ends, with its result.
- The bet record shows the game number, the stake, the result and the hash (`02-rng/01c-bet-01-record.png` to `01c-bet-03-record.png`).

## Rerun

From the repository root, with Node 20 or newer and no packages to install. Each step is its own script:

```
node gamdom/audits/crash/02-rng/verify.mjs
node gamdom/audits/crash/04-rtp-payouts/rtp.mjs
```

- `02-rng/verify.mjs` reproduces every round on file from its hash and walks the chain back to the value Gamdom published. It exits with 1 on any failure.
- `04-rtp-payouts/rtp.mjs` computes the exact RTP and writes `04-rtp-payouts/enumeration.json`.

`node gamdom/audits/crash/run.mjs` runs both in order. The rounds of this audit are also in [seeds.csv](seeds.csv).

## Findings

1. **The page does not say that only Crash, Roulette and Hilo use the chain.** It describes a hash chain "for each game", but eight of the eleven Originals use a seed pair. Every link on the page reads "The sample code to generate games hashes and calculate <game> results", and the page publishes the end of a chain only for Crash, Roulette and Hilo.

## Notes

- Gamdom presents its originals as zero edge: the game pays 99 %, and Gamdom states the remaining 1 % is returned through rakeback and bonuses. This audit measures against 99 %. One round in 100 crashes at 1.00×, and the rest reach x with a chance of 1/x, so every cash-out target returns 99.00 %, as measured. The blog post on Zero Edge says Crash runs "with its 100% RTP".

## Open

- More bets, placed over several days at times chosen at random, and the chain between all of them.
- The standard screenshots still missing: the bet history, Gamdom's crash-verifier sandbox for the first and the last round and for a precision test, and the lowest, the highest and an odd cash-out target. `07-evidence/index.json` lists each.
