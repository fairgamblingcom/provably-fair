# Shuffle Stonks

Status: audited. The algorithm is written, reproduces the example of the documentation and reproduces both bets of this audit, with their payout, from the revealed hashes of their rounds.

## The Game

A price chart moves every 250 ms. A round lasts 24 hours, which is 345,600 ticks, and starts at a price of 1000. The player bets that the price goes up or down, with a leverage of 10× to 1000×, and can cash out at any time or set a multiplier at which the bet is cashed out. Every bet has a bust price. When the price reaches it, the bet is closed and the stake is lost.

## How a Result Is Computed

1. `digest = HMAC-SHA256(key = round hash, message = "bitcoinBlockHash:tick")`, one digest per tick
2. `n` = the first four bytes of the digest, read as a little-endian integer
3. `float = (n + 0.5) / 2³²`
4. `return = 0.001 × z(float)`, where z is the inverse of the standard normal distribution
5. `next price = price × (1 + return)`, rounded to ten decimals. Tick 0 is always 1000, and the random number of tick t moves the price to tick t + 1.
6. A bet is closed, and the stake lost, when the price has moved against it by `1 / leverage − buffer × 0.001` of its entry price. The buffer is 0.64 for a leverage below 175 and `0.5906 + 0.442 × (leverage × 0.001 − 0.463)²` from there on.

The hash of a round is revealed when the round has ended. Code: [stonks.mjs](../../provably-fair/stonks.mjs). Specification: [Shuffle's documentation](../../docs/provably-fair-2026-11-22.md), "Game Events", section "Stonks". Shuffle's code takes the inverse of the normal distribution from a library. This repository uses no packages, so `stonks.mjs` computes it from its definition, with 34 decimals, and rounds it to a double. The five prices of the documentation's example come out the same to all ten decimals.

## What Is on File

- Bet 1 of 2026-11-22: 0.01 USDT, up, leverage 1000×, cash-out at 2.00×. The bet was closed after 500 ms at a price of 629.34 and lost. The bet record names the start tick 324016 and the end tick 324018 and the seed, a Bitcoin block hash. While the round was running it said "The round hash will be revealed after the round ends" in place of the hash. On the day after it shows the hash `d217cdc0…541c`.
- From that hash the price is 629.8186 at tick 324016, 630.3416 at tick 324017 and 629.3385 at tick 324018. The record shows 629.82 as the entry price and 629.34 as the exit price. At a leverage of 1000× the bust price for this entry is 629.6410. Tick 324017 lies above the entry and below the price of a cash-out at 2.00×, and tick 324018 is the first below the bust price. That is the tick at which the bet was closed.
- Reaching tick 324016 takes 324,016 price steps, each rounded to ten decimals. The two prices on the record are reproduced to the two decimals it shows.
- Bet 2 of 2026-11-23, 15:45:36: 0.01 USDT, down, leverage 100×, cash-out at 1.50×. The game cashed it out after 11 seconds and paid 0.01507382. The record names the start tick 212544 and the end tick 212589 and shows 915.32 as the price. On the day after it shows the hash `09ea2eba…344f` of a new round with the same Bitcoin block hash.
- From that hash the price is 920.2737 at tick 212544 and 915.3213 at tick 212589. A bet on a falling price at 100× gains 100 times the fall: `1 + 100 × (1 − 915.3213 / 920.2737)` = 1.5381. At tick 212588 the multiple was 1.4130, so tick 212589 is the first that reaches 1.50, and the bust price of 928.8875 was never reached.
- The payout is that multiple less the fee of 2 %: `0.01 × 1.5381 × 0.98` = 0.0150738296, which the record shows cut to 0.01507382. The balance rose by 0.00507383 over the bet, which is the same amount with the decimals Shuffle keeps in the balance.
- Bet 3 of 2026-11-25, 11:47:41: 0.01 USDT, up, leverage 100×, cash-out at 1.50×. The game cashed it out after 36 seconds and paid 0.01513368, shown as 1.51×. The record names the start tick 155446 and the end tick 155591. Its round runs until 24:00 UTC; the hash is revealed after that.
- Both bets entered at the tick of the moment they were placed, counted from 00:00 UTC: tick 212544 is 14:45:36 UTC, the time of bet 2, and tick 324016 is 22:30:04 UTC, one second after bet 1 was placed. A round runs from 00:00 to 24:00 UTC.

## Rerun

From the root of the repository, with Node and no packages:

```
node shuffle/audits/stonks/02-rng/verify.mjs
```

- `02-rng/verify.mjs` reproduces the example of the documentation and both bets from `02-rng/reference-cases.json`. It fails on any difference.

`node shuffle/audits/stonks/run.mjs` runs the same check.

## Open

- More bets at lower leverage, placed over several days at times chosen at random, some cashed out by hand.
- The RTP that follows from the bust price. The documentation says the buffer was chosen with a computer model so that the best strategy breaks even before the fee. Whether a set cash-out is checked against the multiple before or after the fee: for bet 2 both give the same tick.
- Whether the hashes of the rounds form a chain, and what was published before the first round. The documentation's section does not say.
- A simulation of the price and the standard screenshots.
