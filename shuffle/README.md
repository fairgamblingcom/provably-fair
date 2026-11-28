# Shuffle

All 18 Originals are checked on real bets. Crash, Slide and Stonks are checked on bets placed on several days.

## How Shuffle's Seeds Work

- The server seed is a random 64-character hex string. Before play Shuffle shows its SHA-256 hash, and it reveals the seed after the player has rotated the pair.
- The player sets the client seed. Setting a new one rotates the pair. The nonce counts every bet made with the pair and starts at 1 after a rotation.
- Random bytes: `HMAC-SHA256(key = serverSeed, message = "clientSeed:nonce:round")`, 32 bytes per round. A game that needs more bytes continues with the next round.
- Random numbers: four bytes become one float, `b0/256 + b1/256² + b2/256³ + b3/256⁴`, so there are 2³² possible values.
- Crash, Slide and Stonks do not use a seed pair. Their rounds come from a public hash chain mixed with a Bitcoin block hash.
- With every bet on a game with a seed pair Shuffle's server sends the raw HMAC value of the bet. After the rotation it can be checked against the revealed seed.

The shared code is in [provably-fair/core.mjs](provably-fair/core.mjs). Shuffle's documentation as we audited against it is in [docs/provably-fair-2026-11-22.md](docs/provably-fair-2026-11-22.md).

Every audit reruns with up to three scripts, `02-rng/verify.mjs` for the reference cases, `04-rtp-payouts/rtp.mjs` for the exact RTP and `05-simulation/simulate.mjs` for the simulation. The commands are under Rerun in the README of each audit.

## Originals

18 games, as listed on Shuffle on 2026-11-22.

| Game | Randomness | Algorithm | Audit |
|---|---|---|---|
| Baccarat | Seed pair | [baccarat.mjs](provably-fair/baccarat.mjs) | [Audited](audits/baccarat/README.md) |
| Blackjack | Seed pair | [blackjack.mjs](provably-fair/blackjack.mjs) | [Audited](audits/blackjack/README.md) |
| Blitz | Seed pair | [blitz.mjs](provably-fair/blitz.mjs) | [Audited](audits/blitz/README.md) |
| Chicken | Seed pair | [chicken.mjs](provably-fair/chicken.mjs) | [Audited](audits/chicken/README.md) |
| Coinflip | Seed pair | [coinflip.mjs](provably-fair/coinflip.mjs) | [Audited](audits/coinflip/README.md) |
| Crash | Hash chain | [crash.mjs](provably-fair/crash.mjs) | [Audited](audits/crash/README.md) |
| Dice | Seed pair | [dice.mjs](provably-fair/dice.mjs) | [Audited](audits/dice/README.md) |
| Floor is Lava | Seed pair | [floor-is-lava.mjs](provably-fair/floor-is-lava.mjs) | [Audited](audits/floor-is-lava/README.md) |
| Hilo | Seed pair | [hilo.mjs](provably-fair/hilo.mjs) | [Audited](audits/hilo/README.md) |
| Keno | Seed pair | [keno.mjs](provably-fair/keno.mjs) | [Audited](audits/keno/README.md) |
| Limbo | Seed pair | [limbo.mjs](provably-fair/limbo.mjs) | [Audited](audits/limbo/README.md) |
| Mines | Seed pair | [mines.mjs](provably-fair/mines.mjs) | [Audited](audits/mines/README.md) |
| Plinko | Seed pair | [plinko.mjs](provably-fair/plinko.mjs) | [Audited](audits/plinko/README.md) |
| Roulette | Seed pair | [roulette.mjs](provably-fair/roulette.mjs) | [Audited](audits/roulette/README.md) |
| Slide | Hash chain | [slide.mjs](provably-fair/slide.mjs) | [Audited](audits/slide/README.md) |
| Stonks | Hash chain | [stonks.mjs](provably-fair/stonks.mjs) | [Audited](audits/stonks/README.md) |
| Tower | Seed pair | [tower.mjs](provably-fair/tower.mjs) | [Audited](audits/tower/README.md) |
| Wheel | Seed pair | [wheel.mjs](provably-fair/wheel.mjs) | [Audited](audits/wheel/README.md) |

## Limbo Before 2026-11-26

**Until a change found on 2026-11-26, Limbo returned less at high targets.** Shuffle states "a 99% RTP, and that figure is the same at every target".

| | Formula | RTP |
|---|---|---|
| 2026-11-22 | the formula of the documentation | 99.00 % at 1.01×, 98.41 % at 100,000×, 93.06 % at 1,000,000× |
| 2026-11-26 | `0.99 × 2³² / (k + 1)` | 98.98 % to 99.00 % at every target |

Details: [Limbo](audits/limbo/README.md)

## What Holds for Every Game

- Every revealed server seed hashes to the hash shown before play, and every result reproduces from the revealed seed, the client seed and the nonce. Shuffle's verifier shows the same results as our code.
- Every game uses all four bytes of a float, as documented. Every game with a precision test passed it.
- The draws are as even as 2³² floats allow. No outcome is more than 0.0003 % likelier than it should be.
- The rounds of Crash and Slide on file lie on one hash chain, and the example of the documentation lies on the chain of Crash.
- Stonks: both bets on file reproduce from the revealed hash of their round, including the documented fee of 2 % on the payout.

### RTP as Audited

| Game | RTP |
|---|---|
| [Dice](audits/dice/README.md) | about 98.99 % |
| [Limbo](audits/limbo/README.md) | 98.98 % to 99.00 % since 2026-11-26 |
| [Crash](audits/crash/README.md) | 98.9767 % to 99.0000 %, edge taken once per round |
| [Slide](audits/slide/README.md) | 97.9767 % to 98.0000 %, edge taken once per round |
| [Wheel](audits/wheel/README.md), [Mines](audits/mines/README.md), [Hilo](audits/hilo/README.md) | 99 % |
| [Roulette](audits/roulette/README.md) | 97.30 % |
| [Coinflip](audits/coinflip/README.md), [Tower](audits/tower/README.md), [Chicken](audits/chicken/README.md), [Blitz](audits/blitz/README.md), [Floor is Lava](audits/floor-is-lava/README.md) | 98 % |
| [Blackjack](audits/blackjack/README.md) | 99.52 % to 99.63 % with the best play |
| [Plinko](audits/plinko/README.md), [Keno](audits/keno/README.md), [Baccarat](audits/baccarat/README.md) | by setting, see their audits |
