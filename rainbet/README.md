# Rainbet

All 15 Originals are checked on a session of real bets each, against the server and against Rainbet's verifier.

## How Rainbet's Randomness Works

- **Seed pair, for every Original.** Each game reads an endless stream of 32-bit numbers: `HMAC(key = serverSeed, message = "clientSeed:nonce:<game>:<step>")`, every digest cut into 32-bit numbers, step 0, 1, 2 and so on. Eleven games use HMAC-SHA256, eight numbers per step. Blackjack, Keno, Mines and War use HMAC-SHA512, sixteen numbers per step. The game name in the message differs per game (`dice`, `limbo`, `mines` and so on). Hilo, Moles, Tower and Rock Paper Scissors add the round of the game before the name, Plinko adds a round index and `rain`.
- **Unbiased draws.** Dice, Hilo, Plinko, Rock Paper Scissors, Roulette and Tower skip every 32-bit number that would make some results likelier than others (rejection sampling), before they take it modulo the number of results.
- **The nonce starts at 0** and grows by 1 with every bet on the seed pair. The server seed is shown hashed before play and revealed when the seed pair is rotated.
- **Logic versions.** Rainbet's verifier shows the code of the current logic of every game. For nine games it also shows earlier versions and the time each was in use. The current logic of these nine games dates from March to June 2026. Earlier versions used other methods, for example `SHA-256("serverSeed:clientSeed:nonce")` in Dice and Limbo.

All of this comes from Rainbet's page "Provably Fair" and the calculation code its game verifier shows for each game. The page and the code as we read them are in [docs/provably-fair-2026-11-27.md](docs/provably-fair-2026-11-27.md). The shared code is in [provably-fair/core.mjs](provably-fair/core.mjs). For server seed 123, client seed 123 and nonce 1, Rainbet's verifier shows 72.35 for Dice and 1.09× for Limbo, and so does our code.

## Originals

15 games, as listed in Rainbet's verifier on 2026-11-27.

| Game | Randomness | Algorithm | Audit |
|---|---|---|---|
| Baccarat | Seed pair | [baccarat.mjs](provably-fair/baccarat.mjs) | [Audited](audits/baccarat/README.md) |
| Blackjack | Seed pair | [blackjack.mjs](provably-fair/blackjack.mjs) | [Audited](audits/blackjack/README.md) |
| Chicken Cross | Seed pair | [chicken-cross.mjs](provably-fair/chicken-cross.mjs) | [Audited](audits/chicken-cross/README.md) |
| Coinflip | Seed pair | [coinflip.mjs](provably-fair/coinflip.mjs) | [Audited](audits/coinflip/README.md) |
| Dice | Seed pair | [dice.mjs](provably-fair/dice.mjs) | [Audited](audits/dice/README.md) |
| Hilo | Seed pair | [hilo.mjs](provably-fair/hilo.mjs) | [Audited](audits/hilo/README.md) |
| Keno | Seed pair | [keno.mjs](provably-fair/keno.mjs) | [Audited](audits/keno/README.md) |
| Limbo | Seed pair | [limbo.mjs](provably-fair/limbo.mjs) | [Audited](audits/limbo/README.md) |
| Mines | Seed pair | [mines.mjs](provably-fair/mines.mjs) | [Audited](audits/mines/README.md) |
| Moles | Seed pair | [moles.mjs](provably-fair/moles.mjs) | [Audited](audits/moles/README.md) |
| Plinko | Seed pair | [plinko.mjs](provably-fair/plinko.mjs) | [Audited](audits/plinko/README.md) |
| Rock Paper Scissors | Seed pair | [rock-paper-scissors.mjs](provably-fair/rock-paper-scissors.mjs) | [Audited](audits/rock-paper-scissors/README.md) |
| Roulette | Seed pair | [roulette.mjs](provably-fair/roulette.mjs) | [Audited](audits/roulette/README.md) |
| Tower | Seed pair | [tower.mjs](provably-fair/tower.mjs) | [Audited](audits/tower/README.md) |
| War | Seed pair | [war.mjs](provably-fair/war.mjs) | [Audited](audits/war/README.md) |
