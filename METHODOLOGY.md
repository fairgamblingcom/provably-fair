# Methodology

Provably fair has no industry-wide standard. Every casino defines it for itself, and most definitions stop at verifiable randomness. Randomness alone does not make a game fair: the commitment, the random number generator, the game rules, the payout table and the advertised return all have to be checked, and they have to keep being checked after the audit is over.

FairGambling defines and enforces that standard. For every audited game we rebuild the algorithm from the casino's published specification, prove the return mathematically, run millions of simulated rounds through our implementation, and then recompute real bets from the live casino. Live monitoring, which keeps recomputing real bets after the audit, starts game by game; each audit's history shows when. Every implementation, test vector and check record is public.

## Scope

**Entropy models we audit**

- **Client seed + server seed.** The casino commits a seed hash, the player sets a client seed, the outcome depends on both. Dice, Mines, Plinko, Keno, Limbo, card games.
- **Hash chain.** The casino pre-generates a chain of round hashes and publishes the end of the chain. Rounds are revealed and verifiable backwards. Crash, Slide.
- **Hash chain + external entropy.** A hash chain mixed with a public value unknown at commitment time, such as a Bitcoin block hash. Crash on most large operators.

**What we work from**

- The operator's published provably fair specification and any public verifier code
- Player-facing API responses, published seed hashes and revealed seeds
- Public bet histories and the recorded outcomes and payouts
- Our own independent implementation, pinned to a commit

**Not in scope**

- Platform and infrastructure security
- Fund custody and withdrawal processing
- Licensing and regulatory compliance
- Responsible gambling practices
- Anti-money-laundering controls
- Fairness of third-party games that are not provably fair

## Verdicts

| Status | Meaning |
|---|---|
| Verified | Every applicable check passed and monitoring confirms the live game still matches the audited version. |
| Under Review | A change or a mismatch was detected. The affected checks are being rerun. |
| Re-Audit Required | The implementation changed, a finding was not resolved or the monthly re-verification was missed. The audit has to be renewed. |

## Categories

| # | Category | Checks | Evidence folder |
|---|---|---|---|
| 1 | Commitment & Seed Integrity | 6 | `01-commitment` |
| 2 | RNG & Input Integrity | 10 | `02-rng` |
| 3 | Game Logic & Outcome Mapping | 8 | `03-game-logic` |
| 4 | Probability, Multiplier, Payout & RTP Integrity | 9 | `04-rtp-payouts` |
| 5 | Simulation & Statistical Validation | 5 | `05-simulation` |
| 6 | Production Integrity & Cross-Verification | 10 | `06-production` |
| 7 | Audit Evidence & Coverage | 4 | `07-evidence` |
| 8 | Open Verification | 4 | the scripts in each game folder |
| 9 | Audit History & Monitoring | 5 | `09-history` |

Every check has the ID `category.check`, for example `1.1`. A check can only be marked N/A for the reason stated with it, and the audit names that reason.

## 1. Commitment & Seed Integrity

Verifies that each server seed is cryptographically committed before use, remains consistent across its active betting period, and is later revealed exactly as originally committed.

**What it proves.** The casino locked its secret before it saw your bet and revealed exactly that secret afterwards. It could not have chosen a seed that produces a convenient result.

**The audit fails when:**

- A revealed seed does not reproduce its commitment
- A bet was accepted without a commitment observable before it
- A commitment changed outside a verified rotation

### 1.1 Pre-Bet Commitment

A valid server-seed commitment must exist before the corresponding bet is placed.

For every sampled production bet, FairGambling verifies that the commitment was observable before bet_placed_at, reconstructs the commitment using the published hashing algorithm, encoding and byte representation, and confirms that the subsequently revealed server seed reproduces the exact committed digest.

### 1.2 Seed Reveal Integrity

Every revealed server seed must resolve exactly to the commitment previously associated with its active seed period.

FairGambling recomputes each commitment from the raw revealed value using the casino's published encoding rules. UTF-8/hex interpretation, casing, byte conversion and normalization behavior are checked explicitly to ensure the match does not depend on undocumented preprocessing.

### 1.3 Commit-Before-Client-Seed Ordering

The hashed server seed must be visible before the player can set or change the client seed, and the change must take effect for the next bet.

FairGambling verifies the order of operations in the live game: the next server-seed hash is displayed first, the client seed is set afterwards, and bets placed after the change reproduce only with the new client seed. Default client seeds must not be predictable to the casino at commit time. This closes seed grinding: a server seed chosen with knowledge of the client seed could be selected for unfavourable early outcomes.

N/A when: shared-outcome game without a client seed.

### 1.4 Seed Rotation Integrity

Seed transitions must preserve an unbroken commitment chain between active server-seed periods.

For every observed rotation, FairGambling verifies that the next commitment was published before the new server seed became active, that the previous seed period terminates cleanly, and that no unexplained commitment substitution, overlap or uncommitted activation occurs between periods. Where the implementation exposes a nextServerSeedHash, it is additionally checked against the commitment that becomes active after rotation. A server seed must never be reused across periods of the same player.

N/A when: architecture uses a single hash chain instead of per-player seed rotation.

### 1.5 Active Commitment Consistency

The active server-seed commitment must remain invariant for every bet belonging to the same seed period.

FairGambling groups production bets by active seed period and verifies that each bet references the same expected commitment until a verified rotation occurs. Any mid-period commitment replacement, unexpected hash transition or bet associated with an unknown commitment is treated as an integrity failure.

### 1.6 Chain Index Continuity

Every served round must consume the next index of the committed hash chain, with no gaps, no reuse and no round served from outside the chain.

FairGambling records every round with its chain index and hash, verifies that sha256(hash[n+1]) = hash[n] without gaps, counts rounds against index progression, and checks that a new chain is committed before its first round is served. Skipping a chain index would let the casino choose between precomputed outcomes.

N/A when: architecture does not use a hash chain.

## 2. RNG & Input Integrity

Verifies that the published RNG pipeline can be independently reconstructed byte-for-byte from the disclosed inputs, with no hidden state or undocumented transformations required to reproduce production results.

**What it proves.** The random stream is determined entirely by the disclosed inputs, built exactly as the casino publishes it. No hidden input can influence a result, and every result can be recomputed by anyone.

**The audit fails when:**

- Our reimplementation does not reproduce the published RNG
- The client seed does not change the generated bytes
- A result depends on an undisclosed input
- Any unexplained nondeterminism

### 2.1 Independent RNG Reimplementation

FairGambling independently reconstructs the casino's published RNG implementation without relying on the casino's own verifier.

The cryptographic primitive, message construction and output processing are reproduced from the public specification and compared byte-for-byte against known reference cases and observed production inputs.

### 2.2 RNG Input Construction

The exact byte sequence entering the RNG must match the published implementation.

FairGambling reconstructs the key and message for every sampled case and verifies field order, separators, encoding, casing, integer representation and serialization byte-for-byte.

### 2.3 Client Seed Inclusion

The client seed must be an actual cryptographic input to the RNG, not merely displayed or stored alongside the bet.

With the server seed, nonce and cursor held constant, FairGambling changes only the client seed and verifies that the underlying HMAC output changes accordingly. The client seed recorded for each production bet must reproduce that bet's exact random stream.

N/A when: shared-outcome game without a client seed.

### 2.4 Nonce Sequencing & Replay Protection

Every sampled production bet is reproduced using its exact recorded nonce.

FairGambling verifies that the HMAC output bytes correspond to that specific nonce, that bytes generated for an earlier nonce are not reused, and that duplicate server seed + client seed + nonce tuples do not occur. Nonce progression and reset behavior are checked against the published protocol, including seed-rotation boundaries.

N/A when: shared-outcome game without a nonce.

### 2.5 Cursor / Round Expansion

Where a game requires more random bytes than one digest provides, FairGambling verifies the complete expansion mechanism.

Initial cursor position, HMAC block derivation, byte offsets, block boundaries, cursor advancement, cross-block reads and prevention of unintended byte reuse are verified. Games that only consume the initial digest bytes are marked N/A.

N/A when: single-block output sufficient.

### 2.6 Byte → Number Conversion

Raw cryptographic output must be converted into numeric values exactly as published.

FairGambling independently reproduces byte order, chunk width, integer assembly, normalization divisor, floating-point precision, truncation, flooring, rounding and range handling. Intermediate values are compared, not only the final displayed result. Any bias introduced by mapping a 32-bit integer onto a smaller range is quantified and reported.

### 2.7 Exhaustive Input-Space Enumeration

For games whose result depends on a single random value, every possible 4-byte input is evaluated rather than sampled.

FairGambling runs all 4,294,967,296 possible inputs through the audited mapping. This yields exact outcome probabilities independent of any formula, quantifies modulo bias of float × N, and lists every input at which floating-point rounding could move a result across a boundary. Those boundary inputs are then submitted to the casino's verifier and compared.

N/A when: game derives several values from the stream, so the input space is not enumerable.

### 2.8 No Undisclosed Inputs

Observed production results must be fully reproducible using the published inputs alone.

FairGambling checks for dependence on timestamps, session IDs, account state, hidden server state, undocumented counters, additional API parameters, secret configuration or secondary entropy sources.

### 2.9 External Entropy Integrity

Verifies the integrity of any external randomness source incorporated into the final game calculation.

For games using a future Bitcoin block hash, drand round or another independently observable randomness source, FairGambling verifies that the source and reference point are fixed before the value becomes known, that the canonical external value is used exactly, that serialization and encoding match the published implementation, and that the external value is actually consumed by the RNG. The final result must remain independently reproducible from the committed value and external randomness source. For block-based sources, finality (confirmations, reorg handling) and the canonical data source are part of the check.

N/A when: architecture does not use external entropy.

### 2.10 Deterministic Reproduction

Identical inputs must produce identical intermediate and final outputs on every execution.

FairGambling compares the HMAC digest, byte stream, numeric conversion and final game result across independent runs and runtimes. Boundary inputs are also compared against outputs of the casino's production runtime, not only FairGambling's own.

## 3. Game Logic & Outcome Mapping

Verifies that the random values produced by the audited RNG are transformed into game outcomes exactly as defined by the published game logic, across every supported configuration and boundary condition.

**What it proves.** The game turns random values into outcomes exactly as its published rules say, for every configuration a player can choose and at every boundary.

**The audit fails when:**

- Any outcome that deviates from the published rules
- A wrong comparison at a threshold
- A duplicate selection where selection must be without replacement

### 3.1 RNG → Outcome Mapping

The transformation from raw RNG output to the final game result must be independently reproducible.

FairGambling reconstructs every intermediate step including scaling, range mapping, precision, truncation and rounding.

### 3.2 Game Logic Reproduction

Every rule capable of affecting the outcome is independently implemented and tested.

FairGambling reproduces the published game logic for relevant mechanics including target direction, row/risk selection, mine count, card rules, selection logic and game-specific special cases. For card games the exact rule set (dealer stand/hit rules, doubling, splitting, surrender, payouts) is enumerated and each rule is tested.

### 3.3 Win / Loss Condition Integrity

The exact condition determining whether a bet wins or loses must match the displayed rules and production settlement.

Comparison operators, inclusive/exclusive thresholds, target values, over/under direction and settlement behavior are verified directly around every relevant boundary.

### 3.4 Boundary & Edge-Case Testing

Extreme and boundary conditions are explicitly tested rather than inferred from normal samples.

Tests include minimum and maximum RNG values, first and last reachable outcomes, exact thresholds, neighboring values, minimum/maximum multipliers, decimal boundaries, configuration transitions and game-specific extreme states.

### 3.5 Unique Selection & Shuffle Integrity

For games deriving several unique outcomes from one random stream, selection must happen without replacement.

FairGambling verifies selection without replacement, duplicate prevention, shuffle logic, random-byte consumption order, cursor advancement and final permutations. This is relevant for Mines, card shuffles and similar mechanics.

N/A when: game does not perform multi-value selection.

### 3.6 Multi-Step State Integrity

For games played in several steps, every state transition must be deterministic and consistent with the committed random stream.

FairGambling verifies that all outcomes are fixed from the stream when the round starts (e.g. mine positions, card order), that abandoning a round, disconnecting, reloading or partial cash-out does not change any outcome, and that the cursor is consumed in the documented order across steps.

N/A when: game resolves in a single step.

### 3.7 Auto-Cashout Parity & Timing Scope

Automatic cash-outs must settle at exactly the configured multiplier when the round reaches it; the scope of manual cash-out timing is stated explicitly.

FairGambling verifies that a configured auto-cashout at x pays exactly x whenever the reproduced crash point is at or above x. Manual cash-out timing depends on server-side timestamps that cannot be reproduced from the seed; it is either measured with FairGambling-controlled accounts and reported as latency, or marked as outside the verdict.

N/A when: game has no cash-out during the round.

### 3.8 Shared-Round Ordering

For rounds shared by many players, betting must close before the round outcome becomes knowable and every player must receive the same round index.

FairGambling verifies the betting window closes before the chain hash is revealed, that late bets are rejected, and that all participants settle on the same index and outcome.

N/A when: game is played per player, not in shared rounds.

## 4. Probability, Multiplier, Payout & RTP Integrity

Verifies every outcome probability, multiplier, payout and RTP independently from the underlying game mathematics, so a correct RNG cannot hide incorrect probabilities or payouts.

**What it proves.** The advertised return is real. We derive it from the probability and multiplier of every outcome, without using the casino's own numbers, and the payouts settle exactly as calculated.

**The audit fails when:**

- Calculated RTP differs from the advertised RTP beyond disclosed rounding
- Any outcome maps to the wrong multiplier
- A payout differs from stake × multiplier at documented precision

### 4.1 Outcome Probability Reconstruction

Every possible outcome and its probability are derived independently from the audited game logic.

The complete outcome space is enumerated from the audited implementation; probabilities must sum to exactly one with no unaccounted outcomes. The win probability for every target and configuration is counted from this result space, never taken from the displayed win chance.

### 4.2 Multiplier Formula Reproduction

The multiplier calculation is independently reproduced from the actual win probability and house-edge parameters.

FairGambling derives the multiplier from the exact win probability and compares the raw and displayed values.

### 4.3 Outcome-to-Multiplier Mapping

Every possible outcome must resolve to the correct published payout multiplier.

Each reachable outcome is mapped to its multiplier and compared with the published payout table.

### 4.4 Independent RTP & House Edge Derivation

FairGambling independently derives the theoretical RTP from the complete probability and payout model.

EV(i) = P(i) × Multiplier(i) is computed for every outcome and summed to the theoretical RTP; the house edge is 1 − RTP. The casino's advertised RTP is treated only as a comparison value. It is never used as an input to the calculation.

### 4.5 Max-Win Cap & Stake-Band EV

Where a maximum win or maximum profit applies, the effective RTP is derived as a function of stake, because capped multipliers reduce expected value for larger stakes.

FairGambling takes the documented max-win rule for the game and computes RTP(stake) = Σ P(i) × min(Multiplier(i), cap ÷ stake). The stake at which the cap first binds and the RTP at representative stakes are published. Where no cap is documented, the RTP is stated as valid without a cap and the cap is marked as not verified.

N/A when: no maximum win documented for this game.

### 4.6 Strategy-Dependent RTP Declaration

For games where player decisions change the return, the exact rule set and the strategy assumed for the published RTP are declared and the RTP is derived under them.

FairGambling enumerates the rule set (e.g. dealer stands on soft 17, double after split, surrender, blackjack payout) and derives the RTP under the stated optimal strategy. Payouts for every rule outcome are verified separately from the strategy assumption.

N/A when: game has no player decisions after the bet.

### 4.7 Precision, Rounding & Settlement Integrity

Every intermediate and final calculation is verified at the precision actually used by the game.

Small differences in rounding can change multipliers, payouts and ultimately effective RTP. FairGambling reproduces the complete arithmetic path from raw probability through multiplier calculation to final settlement: integer vs floating-point arithmetic, intermediate precision, rounding stage, floor/round/ceil/truncation, raw vs displayed multiplier, settlement precision, token decimals and payout caps. Stake × multiplier, net profit and payout caps are recalculated at this precision and compared with production settlements.

### 4.8 Settlement Currency & Conversion

The amount actually credited to the player must be reproducible, including currency, token decimals, conversion rate and the moment the rate is taken.

FairGambling identifies which amount is authoritative (crypto or fiat display), reproduces the credited token amount from stake, multiplier, token decimals and the documented rounding, and verifies that any fiat conversion uses the rate at the documented moment. The displayed fiat value is treated as a derived number, not as the settlement.

### 4.9 Configuration Coverage Matrix

Every player-selectable setting that changes probabilities, multipliers or RTP is independently verified, has its own derived RTP and is listed in the audit manifest.

One matrix per game with one row per configuration (e.g. Plinko rows × risk, Dice target × direction, Mines mine count) and three columns: game logic verified, RTP independently derived, listed in the manifest. No configuration is inferred from another; anything not in the matrix is outside verified coverage.

## 5. Simulation & Statistical Validation

Verifies that the audited implementation behaves according to the independently derived mathematical model, and that observed production results remain statistically consistent with both.

**What it proves.** The implementation behaves like the mathematics across millions of rounds, in every configuration, and real production results follow the same distribution.

**The audit fails when:**

- Simulated RTP outside the predefined statistical bounds
- Outcome distribution rejected in any configuration
- Casino verifier disagrees with our implementation

### 5.1 Large-Scale Model Simulation

The exact audited implementation is executed across a sufficiently large, reproducible simulation set.

Simulation size is selected according to game variance, outcome space and configuration count. The number of rounds per configuration is published with the audit.

### 5.2 Theoretical / Simulated RTP Validation

The simulated RTP is compared against the independently derived theoretical RTP using statistical bounds defined before the run.

The expected interval is fixed before the simulation runs and depends on variance and round count. Because many configurations and buckets are tested in one run, a family-wise error level is fixed in advance so that the expected number of chance failures across all tests is stated, not hidden.

### 5.3 Full Outcome Distribution Validation

Aggregate RTP alone is not enough.

FairGambling verifies the frequency of individual outcomes against the independently derived probability model, including win/loss frequency, multiplier distributions, high-paying outcomes and relevant tail behavior.

### 5.4 Configuration-Level Simulation Coverage

Each probability- or RTP-affecting configuration is simulated independently against its own mathematical model.

No configuration is merged into another or skipped.

### 5.5 Production Distribution Validation

Observed production is compared against both the mathematical model and FairGambling simulation.

Mathematical Model → FairGambling Simulation → Observed Production: outcome frequencies, win rates, multiplier frequencies, configuration-specific distributions and tail events are compared. Rare outcomes are not claimed as validated while the sample is too small. Each production test has a pre-registered minimum sample; below it the test is reported as not yet powered and never as passed.

## 6. Production Integrity & Cross-Verification

Verifies that the same production bet remains consistent across every observable layer, from the displayed result and network response to the casino verifier, FairGambling reproduction and final settlement.

**What it proves.** The live game, today, still computes outcomes and payouts exactly like the implementation we audited, and every observable layer agrees. If it ever stops doing so, the ledger shows it within hours.

**The audit fails when:**

- A confirmed outcome or payout mismatch
- Inputs that differ between layers
- An undocumented transformation between result and settlement

### 6.1 Sampling Frame & Sentinel Coverage

The source of every reproduced production bet is disclosed, and part of the sample comes from FairGambling-controlled accounts the casino cannot distinguish from players.

FairGambling publishes how many bets come from the public bet feed and how many from its own sentinel accounts, and which stake bands, currencies, regions, funds types and clients those accounts cover. Public-feed bets can only be verified when the seed was revealed, so the sentinel share is what makes the sample independent of the casino's choices.

### 6.2 Displayed Result Consistency

The result displayed to the player must match the result persisted in the corresponding production bet record.

Display and persisted record are captured independently and compared.

### 6.3 Network Request / Response Integrity

Observable production traffic is inspected for consistency.

Bet reference, game configuration, seeds, nonce, cursor/round where applicable, outcome, multiplier and payout are compared across request and response.

### 6.4 Production Record Integrity

The persisted bet history/detail record must remain internally consistent with the production event that created it.

Bet history and bet detail are compared with the captured event, including after settlement.

### 6.5 Casino Verifier Parity

Representative production cases are compared across Casino Result = Casino Verifier = FairGambling.

Each case must produce the identical result in all three. The verifier's own version is tracked, since it can be updated separately from the game. Representative production cases across different seeds, nonces, configurations, thresholds and implementation-sensitive boundaries are used, including exact win/loss boundaries, seed rotations and high multipliers.

### 6.6 Independent Production Reproduction

Real production bets are replayed through the exact FairGambling implementation pinned to the audited revision.

Every sampled bet is recomputed and compared with the recorded outcome.

### 6.7 Independent Settlement & Payout Verification

Outcome correctness and financial settlement correctness are verified separately.

FairGambling independently recalculates multiplier, gross payout and net profit/loss using the audited probability model, payout formula and rounding rules. The comparison uses the credited amount, not the displayed value.

### 6.8 Cross-Layer Input Integrity

FairGambling traces the same cryptographic and game inputs across Frontend → Network → Bet Record → Casino Verifier → FairGambling → Settlement.

Server commitment, revealed seed, client seed, nonce, cursor and game configuration must remain consistent on every layer. Where the player sets a custom client seed, the selected value is traced from the UI through the network request to the recorded bet and the RNG input; custom and default seeds must use the same logic with no silent replacement.

### 6.9 Segment Invariance

The same implementation, payout table and caps must apply regardless of account type, funds type, currency, region, VIP level or client.

Using sentinel accounts across segments, FairGambling reproduces bets placed with real and bonus funds, in several currencies and regions, on web and app, and verifies that every segment settles with the identical audited implementation.

### 6.10 Nonce-Index Distribution

Production outcomes are compared across nonce positions and seed age to detect outcomes that depend on where in a seed period the bet was placed.

FairGambling groups production bets by nonce index band and seed age and tests that the outcome distribution is the same in every band. A seed selected with knowledge of the client seed would show up as a bias in the earliest nonces.

N/A when: shared-outcome game without a nonce.

## 7. Audit Evidence & Coverage

Verifies that the audit is fully documented, version-pinned and cryptographically tied to the exact implementation, configurations and evidence used to reach the verdict.

**What it proves.** The scope of the audit is explicit: which games, which configurations, which checks applied and which evidence backs them.

**The audit fails when:**

- Missing or unpinned audit revision
- Covered configurations not documented

### 7.1 Machine-Readable Audit Manifest

A structured manifest identifies the audit and fixes its scope.

It contains the Audit ID (FairGambling Provably Fair, year/month, operator/game abbreviation, revision), the exact GitHub commit every result refers to, the applicable / N/A matrix with a technical rationale per N/A check, the configuration matrix, simulation parameters and per-configuration round counts, the sampling frame, the headline evidence (simulation volume, production sample, verifier cross-checks) and the evidence-bundle hash.

### 7.2 Reference Input / Output Cases

Deterministic reference cases are published with the audit.

The implementation can be independently rerun against exact expected intermediate and final outputs.

### 7.3 Evidence Bundle Integrity

All audit evidence is bound into a versioned package and cryptographically hashed.

The bundle hash is published with the audit revision. The hash is also recorded in a signed commit, so it can be checked outside FairGambling's own pages.

### 7.4 Published Production Dataset

The production bets used for the verdict are published so the production checks can be rerun by anyone.

Bet IDs, inputs, recorded outcomes and settlements, and FairGambling's reproduction of each are published with the audit revision, with player identities removed.

## 8. Open Verification

Verifies that the audited implementation, simulation environment and supporting audit artifacts are publicly available and can be independently reproduced without relying on FairGambling infrastructure.

**What it proves.** An independent third party can reproduce the audit with public code, a pinned commit and documented commands.

**The audit fails when:**

- The audit cannot be reproduced from public material

### 8.1 Public Audited Implementation

The exact implementation used during the audit is published in a public repository pinned to the audited GitHub commit.

Anyone can inspect the same code that produced the audit results.

### 8.2 Public Simulation Environment

The simulation code, configuration set, deterministic simulation seed, statistical parameters and output calculations are published.

Rerunning the simulation produces the same results.

### 8.3 Reproducible Build Environment

The required runtime, dependency versions and lockfiles are published.

Reproduction does not depend on unspecified environments.

### 8.4 Independent Reproduction

Documented commands reproduce core implementation checks, reference cases, RTP calculations and simulations without private FairGambling services.

For example: npm run verify -- duel/dice The published production dataset is rerun as part of the same command.

## 9. Audit History & Monitoring

Documents the complete audit lifecycle, including revisions, detected implementation changes, re-audits, status transitions and the continuity of ongoing production monitoring.

**What it proves.** The audit has a complete public history: what changed, when it was rechecked and when monitoring was interrupted or resumed.

**The audit fails when:**

- A status change or monitoring gap not shown in the history

### 9.1 Audit Event Log

Every audit revision, re-audit, implementation change, payout or RTP change and status transition is preserved in one append-only log.

Each entry carries a timestamp, a type (revision, re-audit, implementation change, payout change, status change), the trigger, the affected checks and the resulting verdict. Nothing is removed or rewritten; earlier revisions remain available.

### 9.2 Production Implementation Change Detection

Material changes to audit-relevant production components are monitored.

RNG specification, casino verifier, game formulas, payout tables, configuration options, public implementation/documentation, relevant network structures and settlement behavior are watched; changes trigger a rerun of affected checks.

### 9.3 Re-Audit Trigger Matrix

For every type of change, the checks that must rerun before the status can return to Verified are defined in advance.

A published matrix maps change types (verifier, RNG specification, game formula, payout table, configuration set, settlement behaviour, documentation) to the checks that rerun. A payout-table change, for example, reruns the RTP, settlement, simulation and production reproduction checks, not only the RTP derivation.

### 9.4 Monitoring Continuity Log

Continuous production monitoring is tracked separately from the baseline audit verdict.

Every interruption or delayed source is recorded with start time, duration and recovery time. Monitoring downtime does not automatically invalidate the audit. A maximum tolerated gap is defined; beyond it the monitoring status visibly degrades.

### 9.5 Last Audit Date & Latest Production Check

Both the latest complete audit date and the most recent successful production reproduction are shown.

The two dates are shown separately: one for the full audit, one for the production monitoring.
