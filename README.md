# Provably Fair Audits

By [FairGambling](https://fairgambling.com), the transparency platform for crypto casinos.

We built FairGambling to give players a more transparent and fair way to play. This repository is the fair part: every provably fair audit we run, with the code and the bets behind it.

## What This Is

"Provably fair" is a promise: the casino cannot change a result after you bet, and you can check that yourself. In practice almost nobody checks. It takes the algorithm of every game, the seeds of every bet and the math behind every payout.

We do that work for the in-house games of the largest crypto casinos and publish all of it. For every game we rebuild the algorithm from scratch, calculate the exact return to player and recompute thousands of real bets from their seeds. The code, the bets and the screenshots behind every result are in this repository, so you do not have to take our word for any of it.

## Status

| Casino | Originals | Audited |
|---|---|---|
| [Stake](stake/README.md) | 31 | 31 |
| [Rainbet](rainbet/README.md) | 15 | 15 |
| [Shuffle](shuffle/README.md) | 18 | 18 |
| [Duel](duel/README.md) | 13 | 12 |
| [Gamdom](gamdom/README.md) | 11 | 11 |

Duel's 13th Original, Rock Paper Scissors, is played between players and not against the casino, so it is not part of the audit. The games on a hash chain (Crash and Slide at Stake and Shuffle, Stonks at Shuffle, Crash and Roulette at Gamdom) are checked on bets placed on several days.

How these casinos compare beyond their games is in the [FairGambling Ranking](https://fairgambling.com/casinos).

## What an Audit Answers

Every game is taken through the same nine questions.

| | Question | How we answer it |
|---|---|---|
| 1 | Can the casino change your result after you bet? | We record the hash of the server seed before play and check that the seed revealed later matches it. |
| 2 | Is the randomness real, and does your seed actually count? | We rebuild the random number generator from the casino's specification and reproduce it byte for byte. |
| 3 | Does the game turn the random number into the right result? | We write our own version of the game and compare it with the casino's results in every setting. |
| 4 | Does the game pay back what the casino claims? | We calculate the return from every possible outcome, not from a sample. |
| 5 | Does the game behave like the math over millions of rounds? | We simulate millions of rounds and test them against the exact probabilities. |
| 6 | Does the live game still behave like the version we audited? | We recompute real bets: our own, and bets from the public feed. |
| 7 | What exactly was audited? | Every audit lists its games, settings, checks and evidence. |
| 8 | Can you check our work yourself? | The code, the data and the commands are in this repository. |
| 9 | What happened since the audit? | Every change and every re-check is logged. |

Behind the nine questions are 61 individual checks. They are written out in [METHODOLOGY.md](METHODOLOGY.md).

## How a Bet Is Checked

Before you bet, the casino shows you the hash of a secret server seed. You choose a client seed, and every bet gets a counter, the nonce. When you rotate the seeds, the casino reveals the server seed, and every bet you made with it can be recomputed.

This is the whole calculation for one roll of Stake Dice:

```js
import { createHmac } from "node:crypto";

const serverSeed = "123", clientSeed = "123", nonce = 1;

const b = createHmac("sha256", serverSeed).update(`${clientSeed}:${nonce}:0`).digest();
const float = b[0] / 256 + b[1] / 256 ** 2 + b[2] / 256 ** 3 + b[3] / 256 ** 4;
const roll = Math.floor(float * 10001) / 100;

console.log(roll.toFixed(2)); // 46.62
```

Save it as `dice.mjs`, run `node dice.mjs`, and you get 46.62. The casino's own verifier shows the same roll for these seeds.

You do not need a terminal for your own bets: the [FairGambling Verifier](https://fairgambling.com/provably-fair) recomputes them in the browser.

Reproducing a bet is only the first half. A game can be perfectly reproducible and still pay back less than the casino states, because the formula itself decides how often you win. That is why every audit also calculates the exact return of the formula the casino really runs, for every setting a player can choose.

## Where the Evidence Comes From

- **Our own bets.** Up to 10,000 per game, placed from a fixed plan that covers every setting of the game.
- **Bets from the public feed.** Rare results, like very high multipliers, that our own bets would almost never hit. They come from the [Live Bet Feed](https://fairgambling.com/bet-feed), where FairGambling records large bets across casinos around the clock.
- **The casino's verifier.** Each formula is compared with what the casino's own verifier calculates, not only with what its documentation says.
- **Exact math.** Every possible outcome is counted, so the return to player is a calculated number and not an estimate.

## What a Result Means

A passed audit says that the game, as it ran when we tested it, draws its results from committed seeds exactly as the casino documents, and pays the return it states. When something does not match, the audit lists it as a finding, with the bets and the numbers that show it.

An audit says nothing about custody, withdrawals, licensing or third-party games. The full scope is in [METHODOLOGY.md](METHODOLOGY.md). For everything a game audit cannot tell you about a casino, there is the rest of FairGambling.

## More From FairGambling

A fair game is one part of a fair casino. These tools cover the others, all free to use.

| Tool | What you get |
|---|---|
| [Ranking](https://fairgambling.com/casinos) | Every major crypto casino scored on fairness, reputation and real size |
| [Analytics](https://fairgambling.com/analytics) | Deposits, player activity and market share, read from the blockchain |
| [Reputation](https://fairgambling.com/reputation) | What is being said about each casino across public sources |
| [Reviews](https://fairgambling.com/reviews) | Reviews from players, before you deposit |
| [Complaints](https://fairgambling.com/complaints) | Disputes between players and casinos, mediated by FairGambling |
| [Live Bet Feed](https://fairgambling.com/bet-feed) and [Players](https://fairgambling.com/players) | Large bets as they happen, and the players behind them |
| [Streamers](https://fairgambling.com/streamers) | Gambling streamers and the casinos they play at |
| [My Stake Stats](https://fairgambling.com/stake-stats) | Your own Stake bet history analyzed, with your real return per game |
| [Bonus Calculator](https://fairgambling.com/bonus-calculator) and [Bonus Calendar](https://fairgambling.com/calendar) | What a bonus is worth, and when the next ones are due |
| [Blackjack Trainer](https://fairgambling.com/blackjack-trainer) | Practice the correct play for every hand |

How FairGambling is funded and how it stays independent is written down in the [Transparency Notice](https://fairgambling.com/transparency).

## Repository Layout

```
METHODOLOGY.md          the 61 checks
<casino>/
  README.md             how the casino's seeds work, its games, the status of each
  docs/                 archive of the casino's own documentation, with the date it was copied
  provably-fair/        one file per game: algorithm, payout rule, exact math
  audits/<game>/        the evidence for one game
audits.json             every audit with its ID and bundle hash
verify.mjs              reruns an audit and checks its evidence bundle (npm run verify)
simulation-chart.mjs    draws the charts of every simulation
```

The evidence of a game is sorted into folders, one per question above: `01-commitment`, `02-rng`, `03-game-logic`, `04-rtp-payouts`, `05-simulation`, `06-production`, `07-evidence`, `09-history`.

Every game has an Audit ID and a manifest, `audit.json`, with the hash of its evidence bundle; `audits.json` lists them all. `npm run verify -- duel/dice` reruns one game and checks its bundle against the manifest, `npm run verify` checks every bundle. No packages are installed.

Three scripts recompute a game, and `run.mjs` in the game's folder runs them in order:

| Script | What it does |
|---|---|
| `02-rng/verify.mjs` | Checks the seed commitment and recomputes every recorded bet |
| `04-rtp-payouts/rtp.mjs` | Computes the exact RTP of every setting |
| `05-simulation/simulate.mjs` | Simulates millions of rounds, tests them against the exact chances and draws the charts |

Requirements: Node.js 20 or newer for the scripts, and Git LFS to download the screenshots.
