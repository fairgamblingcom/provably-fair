# Stake

All 31 Originals are checked on real bets. Crash and Slide are checked on bets placed on several days.

## How Stake's Seeds Work

- The server seed is a random 64-character hex string. Before play Stake shows its SHA-256 hash, and it reveals the seed when the player rotates the pair.
- The player sets the client seed. The nonce counts every bet made with the pair and starts at 1 after a rotation. All games on the account share one pair and one nonce.
- Random bytes: `HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round. A game that needs more bytes continues with the next round.
- Random numbers: four bytes become one float, `b0/256 + b1/256² + b2/256³ + b3/256⁴`, so there are 2³² possible values.
- Games that cannot repeat a result (Keno, Mines, Pump, Chicken, Video Poker, Dragon Tower) draw without replacement: `floor(float × items left)`.
- Crash and Slide do not use a seed pair. Every round comes from one public hash chain mixed with a Bitcoin block hash.

The shared code is in [provably-fair/core.mjs](provably-fair/core.mjs). Stake's documentation as we audited against it is in [docs/provably-fair-2026-11-20.md](docs/provably-fair-2026-11-20.md), and Stake's own verifier is at https://stake.com/provably-fair/calculation.

## Originals

31 games, as listed on Stake on 2026-11-10.

| Game | Randomness | Algorithm | Audit |
|---|---|---|---|
| Baccarat | Seed pair | [baccarat.mjs](provably-fair/baccarat.mjs) | [Audited](audits/baccarat/README.md) |
| Bars | Seed pair | [bars.mjs](provably-fair/bars.mjs) | [Audited](audits/bars/README.md) |
| Blackjack | Seed pair | [blackjack.mjs](provably-fair/blackjack.mjs) | [Audited](audits/blackjack/README.md) |
| Blue Samurai | Seed pair | [blue-samurai.mjs](provably-fair/blue-samurai.mjs) | [Audited](audits/blue-samurai/README.md) |
| Cases | Seed pair | [cases.mjs](provably-fair/cases.mjs) | [Audited](audits/cases/README.md) |
| Chicken | Seed pair | [chicken.mjs](provably-fair/chicken.mjs) | [Audited](audits/chicken/README.md) |
| Crash | Hash chain | [crash.mjs](provably-fair/crash.mjs) | [Audited](audits/crash/README.md) |
| Darts | Seed pair | [darts.mjs](provably-fair/darts.mjs) | [Audited](audits/darts/README.md) |
| Diamonds | Seed pair | [diamonds.mjs](provably-fair/diamonds.mjs) | [Audited](audits/diamonds/README.md) |
| Dice | Seed pair | [dice.mjs](provably-fair/dice.mjs) | [Audited](audits/dice/README.md) |
| Dragon Tower | Seed pair | [dragon-tower.mjs](provably-fair/dragon-tower.mjs) | [Audited](audits/dragon-tower/README.md) |
| Drill | Seed pair | [drill.mjs](provably-fair/drill.mjs) | [Audited](audits/drill/README.md) |
| Flip | Seed pair | [flip.mjs](provably-fair/flip.mjs) | [Audited](audits/flip/README.md) |
| Hilo | Seed pair | [hilo.mjs](provably-fair/hilo.mjs) | [Audited](audits/hilo/README.md) |
| Keno | Seed pair | [keno.mjs](provably-fair/keno.mjs) | [Audited](audits/keno/README.md) |
| Limbo | Seed pair | [limbo.mjs](provably-fair/limbo.mjs) | [Audited](audits/limbo/README.md) |
| Mines | Seed pair | [mines.mjs](provably-fair/mines.mjs) | [Audited](audits/mines/README.md) |
| Moles | Seed pair | [moles.mjs](provably-fair/moles.mjs) | [Audited](audits/moles/README.md) |
| Packs | Seed pair | [packs.mjs](provably-fair/packs.mjs) | [Audited](audits/packs/README.md) |
| Plinko | Seed pair | [plinko.mjs](provably-fair/plinko.mjs) | [Audited](audits/plinko/README.md) |
| Prime Dice | Seed pair | [prime-dice.mjs](provably-fair/prime-dice.mjs) | [Audited](audits/prime-dice/README.md) |
| Pump | Seed pair | [pump.mjs](provably-fair/pump.mjs) | [Audited](audits/pump/README.md) |
| Rock Paper Scissors | Seed pair | [rock-paper-scissors.mjs](provably-fair/rock-paper-scissors.mjs) | [Audited](audits/rock-paper-scissors/README.md) |
| Roulette | Seed pair | [roulette.mjs](provably-fair/roulette.mjs) | [Audited](audits/roulette/README.md) |
| Scarab Spin | Seed pair | [scarab-spin.mjs](provably-fair/scarab-spin.mjs) | [Audited](audits/scarab-spin/README.md) |
| Slide | Hash chain | [slide.mjs](provably-fair/slide.mjs) | [Audited](audits/slide/README.md) |
| Snakes | Seed pair | [snakes.mjs](provably-fair/snakes.mjs) | [Audited](audits/snakes/README.md) |
| Tarot | Seed pair | [tarot.mjs](provably-fair/tarot.mjs) | [Audited](audits/tarot/README.md) |
| Tome of Life | Seed pair | [tome-of-life.mjs](provably-fair/tome-of-life.mjs) | [Audited](audits/tome-of-life/README.md) |
| Video Poker | Seed pair | [video-poker.mjs](provably-fair/video-poker.mjs) | [Audited](audits/video-poker/README.md) |
| Wheel | Seed pair | [wheel.mjs](provably-fair/wheel.mjs) | [Audited](audits/wheel/README.md) |

## Results

The details and the evidence are in the README of each game.

### Where the RTP Depends on the Setting or the Play

| Game | RTP |
|---|---|
| [Baccarat](audits/baccarat/README.md) | Banker 98.94 %, Player 98.77 %, Tie 85.88 % |
| [Keno](audits/keno/README.md) | 98.65 % to 99.07 % by setting |
| [Plinko](audits/plinko/README.md) | 98.91 % to 99.16 % by setting |
| [Blackjack](audits/blackjack/README.md) | 99.43 % with the best decision in every hand; insurance 92.31 % |
| [Video Poker](audits/video-poker/README.md) | Needs the best hold in every hand |
| [Crash](audits/crash/README.md) | 98.9767 % to 99.0000 %, the edge taken once per round |
| [Slide](audits/slide/README.md) | 97.9767 % to 98.0000 %, the edge taken once per round |

### Gaps in Stake's Documentation

- **Boards, tables and multipliers are not documented** for Darts, Plinko, Snakes and Moles, and the chances of the symbols are not published for Blue Samurai.
- **Crash and Slide:** the documentation refers to a seeding thread on BitcoinTalk. The method is not on Stake's site. [Crash](audits/crash/README.md), [Slide](audits/slide/README.md)

### What Holds for Every Game

- Every revealed server seed hashes to the hash shown before play, and every result reproduces from the revealed seed, the client seed and the nonce. Stake's calculation page shows the same steps as our code.
- Every game uses all four bytes of a float, as documented.
- The rounds of Crash and Slide on file lie on one hash chain each.
