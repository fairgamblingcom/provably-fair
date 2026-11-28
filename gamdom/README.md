# Gamdom

All 11 Originals are checked on real bets: the 8 games on a seed pair are checked on a session of 15 or 16 bets each, the 3 games on the hash chain on their first rounds.

## How Gamdom's Randomness Works

Gamdom uses two methods. Its page "Provably Fair" describes only the first.

- **Hash chain, for Crash, Roulette and Hilo.** Every round has a hash. The hash of a round is the SHA-256 of the hash of the round after it, so the whole chain was fixed before the first round. For each of the three games Gamdom publishes the SHA-256 of the last hash of a chain of 10 million, with the game number it starts at.
  - Crash: `HMAC-SHA256(key = round hash, message = salt)`. A digest divisible by 100 is an instant crash at 1.00×. Otherwise the first 52 bits `h` give `floor(2⁵² / (2⁵² − h) × 100) / 100`.
  - Roulette and Hilo: `SHA-256` of the JSON text `["<round hash>","<salt>"]`, its first 52 bits modulo 101 (Roulette) or modulo 800 (Hilo).
  - The salt of all three is `00000000000000000000edc5e1ed1ff95db154803c98356e3856e8eb8c74fd2d`.
- **Seed pair, for the other eight games.** `HMAC-SHA512(key = serverSeed, message = "clientSeed-nonce")`, 128 hex characters per bet.
  - Dice, Plinko and Slide read the hex in steps of 10 characters (40 bits) and take the first value up to 1,000,000,000,000. Dice takes it modulo 10⁹, Plinko modulo 10⁶, Slide modulo 2³² − 1.
  - Mines, Keno, Pocket Dice and Blackjack read 4 hex characters (16 bits) per draw and take `floor(value / 65536 × n)`.
  - Twist takes the first 8 hex characters modulo 1,000,000 and looks the symbol up in a table of weights that depends on the state of the game.

All of this comes from the sample code Gamdom links for each game. The page and the code as we read them are in [docs/provably-fair-2026-11-24.md](docs/provably-fair-2026-11-24.md). The shared code is in [provably-fair/core.mjs](provably-fair/core.mjs).

- The first bet after a rotation has nonce 1. The server seed of a pair is revealed in the bet records once the pair is rotated.
- With every bet the server sends the raw result of the game and the nonce. After every bet it sends the balance in units of 0.000001.
- **Zero Edge.** Gamdom presents its originals as zero edge: the games pay 99 %, and Gamdom states the remaining 1 % is returned through rakeback and bonuses, for the first 5,000 USD of wagers a day. These audits measure every game against 99 %.

## Originals

11 games, as listed on Gamdom on 2026-11-24.

| Game | Randomness | Algorithm | Audit |
|---|---|---|---|
| Blackjack | Seed pair | [blackjack.mjs](provably-fair/blackjack.mjs) | [Audited](audits/blackjack/README.md) |
| Crash | Hash chain | [crash.mjs](provably-fair/crash.mjs) | [Audited](audits/crash/README.md) |
| Dice | Seed pair | [dice.mjs](provably-fair/dice.mjs) | [Audited](audits/dice/README.md) |
| Hilo | Hash chain | [hilo.mjs](provably-fair/hilo.mjs) | [Audited](audits/hilo/README.md) |
| Keno | Seed pair | [keno.mjs](provably-fair/keno.mjs) | [Audited](audits/keno/README.md) |
| Mines | Seed pair | [mines.mjs](provably-fair/mines.mjs) | [Audited](audits/mines/README.md) |
| Plinko | Seed pair | [plinko.mjs](provably-fair/plinko.mjs) | [Audited](audits/plinko/README.md) |
| Pocket Dice | Seed pair | [pocket-dice.mjs](provably-fair/pocket-dice.mjs) | [Audited](audits/pocket-dice/README.md) |
| Roulette | Hash chain | [roulette.mjs](provably-fair/roulette.mjs) | [Audited](audits/roulette/README.md) |
| Slide | Seed pair | [slide.mjs](provably-fair/slide.mjs) | [Audited](audits/slide/README.md) |
| Twist | Seed pair | [twist.mjs](provably-fair/twist.mjs) | [Audited](audits/twist/README.md) |

## Results

The details and the evidence are in the README of each game.

### Where the Game Differs From Its Description or Its 99 %

| Game | What we found |
|---|---|
| [Hilo](audits/hilo/README.md) | Hi and Lo pay the multiplier shown with two decimals, not the exact one. Six of the 22 Hi and Lo bets return 98.75 % or 98.92 % instead of 99 %. |
| [Pocket Dice](audits/pocket-dice/README.md) | A total equal to the target loses, although the description says the stake is returned. |
| [Blackjack](audits/blackjack/README.md) | The deck is unlimited, not a single deck as the description suggests. The same card came twice in one hand. |
| [Dice](audits/dice/README.md) | The bet history and the bet record show a wrong multiplier on some wins, for example x1.33 for a win of 1.3199×. The payout is right. |
| [Slide](audits/slide/README.md) | Slide is a Limbo, and its RTP is about 99.07 %, not 99 %. |

Smaller differences are listed in the README of each game.

### What Holds for Every Game

- **Dice, Slide, Plinko, Mines, Keno, Pocket Dice, Blackjack and Twist:** the revealed server seed hashes to the hash shown before play, every roll reproduces from the revealed seed, the client seed and the nonce, and Gamdom's verifier shows the same results as our code.
- **Crash and Roulette:** the rounds on file reproduce from their hashes, lie on one chain and lead back to the end of the chain Gamdom published.
- **Hilo:** 94 rounds reproduce the cards the server announced, lie on one chain and lead back to the end of the chain Gamdom published.

## Rerun

Every audit folder has the same scripts, run from the repository root with Node 20 or newer and no packages to install. `02-rng/verify.mjs` checks the reference cases, `04-rtp-payouts/rtp.mjs` computes the exact RTP, and `05-simulation/simulate.mjs` runs the simulation; Crash, Roulette and Hilo have no simulation. `run.mjs` in each folder runs them in order, for example `node gamdom/audits/dice/run.mjs`. The README of each game lists its commands under Rerun.
