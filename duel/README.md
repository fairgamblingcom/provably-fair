# Duel

12 of the 13 Originals are checked on sessions of real bets; Rock Paper Scissors is played between players and is not audited.

Duel shows its public chat next to every game. On every screenshot of these audits the chat is pixelated, so that the names and messages of other players are not published. Each screenshot's entry in `07-evidence/index.json` says so. Nothing else on the screenshots is changed.

## How Duel's Randomness Works

- **One seed pair for all games.** The next hash shown during a session of one game became the active hash of the next game. The first bet after a rotation has nonce 0.
- **Seed pair, for most games.** `HMAC-SHA256(key = serverSeed read as hex bytes, message = "clientSeed:nonce")`, in some games with a third part `":cursor"` for every further random number a round needs. Duel shows the SHA-256 of the server seed before play and reveals the seed afterwards.
- **Unbiased draws.** Dice, Mines, Keno, Blackjack, Hilo, Video Poker, Beef and Groomer's Van read the digest in steps of 8 hex characters (32 bits) and skip every value that would make some results likelier than others (rejection sampling), before they take it modulo the number of results. Plinko and Limbo need no such step.
- **drand, for Crash and Castle Roulette.** These shared rounds mix the server seed with a value of drand, a public source of randomness that nobody can know in advance: `HMAC-SHA256(key = serverSeed, message = "<drand value>:0")`.
- **House edge by bet.** Duel advertises "Zero Edge". Its economics changelog sets a scaling edge that grows with the stake, and the verifier code of Limbo takes the edge of the single bet as an input. The code of Crash has a fixed edge of 0.1 %.

All of this comes from the calculation code Duel's verifier shows for each game. The pages and the code as we read them are in [docs/provably-fair-2026-11-24.md](docs/provably-fair-2026-11-24.md). The shared code is in [provably-fair/core.mjs](provably-fair/core.mjs).

- The first bet after a rotation has nonce 0. The commitment is the SHA-256 of the server seed's bytes.
- After every bet the server sends the balance, split into a locked part and a part free to cash out, to 18 decimals. The result of each bet is in its bet record.

## Originals

12 games. Duel's verifier lists 13 on 2026-11-24; the 13th, Rock Paper Scissors, is played between players and not against Duel, and is not part of this audit.

| Game | Randomness | Algorithm | Audit |
|---|---|---|---|
| Beef | Seed pair | [beef.mjs](provably-fair/beef.mjs) | [Audited](audits/beef/README.md) |
| Blackjack | Seed pair | [blackjack.mjs](provably-fair/blackjack.mjs) | [Audited](audits/blackjack/README.md) |
| Castle Roulette | Server seed and drand | [castle-roulette.mjs](provably-fair/castle-roulette.mjs) | [Audited](audits/castle-roulette/README.md) |
| Crash | Server seed and drand | [crash.mjs](provably-fair/crash.mjs) | [Audited](audits/crash/README.md) |
| Dice | Seed pair | [dice.mjs](provably-fair/dice.mjs) | [Audited](audits/dice/README.md) |
| Groomer's Van | Seed pair | [groomers-van.mjs](provably-fair/groomers-van.mjs) | [Audited](audits/groomers-van/README.md) |
| Hilo | Seed pair | [hilo.mjs](provably-fair/hilo.mjs) | [Audited](audits/hilo/README.md) |
| Keno | Seed pair | [keno.mjs](provably-fair/keno.mjs) | [Audited](audits/keno/README.md) |
| Limbo | Seed pair | [limbo.mjs](provably-fair/limbo.mjs) | [Audited](audits/limbo/README.md) |
| Mines | Seed pair | [mines.mjs](provably-fair/mines.mjs) | [Audited](audits/mines/README.md) |
| Plinko | Seed pair | [plinko.mjs](provably-fair/plinko.mjs) | [Audited](audits/plinko/README.md) |
| Video Poker | Seed pair | [video-poker.mjs](provably-fair/video-poker.mjs) | [Audited](audits/video-poker/README.md) |

## Results

The details and the evidence are in the README of each game.

### Zero Edge

| Game | Return in the game | Zero Edge |
|---|---|---|
| [Castle Roulette](audits/castle-roulette/README.md) | 100 % on every sector | Holds in the game itself |
| [Hilo](audits/hilo/README.md) | 100 %, every guess pays the exact inverse of its chance | Holds in the game itself |
| [Dice](audits/dice/README.md) | 99.9 % on every setting | Holds, 0.1 % comes back as rakeback |
| [Limbo](audits/limbo/README.md) | 99.9 % on every target | Holds, 0.1 % comes back as rakeback |
| [Mines](audits/mines/README.md) | 99.9 % on every plan | Holds, 0.1 % comes back as rakeback |
| [Plinko](audits/plinko/README.md) | 99.9 % on all 27 tables | Holds, 0.1 % comes back as rakeback |
| [Keno](audits/keno/README.md) | 99.9 % on all 40 rows | Holds, 0.1 % comes back as rakeback |
| [Crash](audits/crash/README.md) | 99.9 % on every cash-out target | Holds, 0.1 % comes back as rakeback |
| [Beef](audits/beef/README.md) | 99.2 % on every cash-out point | Holds, 0.8 % comes back as rakeback |
| [Video Poker](audits/video-poker/README.md) | 99.900070 % with the best hold | Holds for perfect play |
| [Blackjack](audits/blackjack/README.md) | 99.4296 % with the best play | Holds for perfect play, 0.57 % comes back as rakeback |
| [Groomer's Van](audits/groomers-van/README.md) | 99.73 % ± 0.28 for a bought bonus, 100.31 % ± 1.33 for the base game (simulated) | Consistent with the stated 100 % |

The rakeback was measured on the pool after every bet. Crash: 5,013 rounds check out against Duel's history and the drand network. Castle Roulette: 18 bets in three rounds and 124 finished rounds. Groomer's Van: a bought bonus with all 10 free spins reproduces.

### Where Duel's Documentation Differs From the Game

| Game | What we found |
|---|---|
| [Limbo](audits/limbo/README.md) | The verifier shows the roll before the edge, the game the result after it. |
| [Hilo](audits/hilo/README.md) | Duel's data lists an edge of 0.1 % that the game does not take. |
| [Groomer's Van](audits/groomers-van/README.md) | The trigger spin of a bought bonus does not follow from the published code. It always pays 3×; the free spins after it are fully verifiable. |

Smaller differences are listed in the README of each game.

### What Holds for Every Game

The revealed server seed matches the hash shown before play, every result reproduces, Duel's verifier shows the same results, and every payout recorded is the exact multiplier or target.

## Rerun

Each game folder in `audits/` has up to three scripts, one per part of the proof: `02-rng/verify.mjs` checks every reference case, `04-rtp-payouts/rtp.mjs` computes the exact RTP, and `05-simulation/simulate.mjs` runs the simulation. `run.mjs` runs them in order, for example `node duel/audits/dice/run.mjs`. The commands of each game are in its README.
