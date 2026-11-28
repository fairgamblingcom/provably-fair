// Shuffle Slide.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Game Events", section "Slide": the same chain of round
// hashes as Crash, with its own seed. The documentation does not give the formula of the multiplier. The formula here
// reproduces the rounds on file: shuffle/audits/slide/02-rng/reference-cases.json.
import { INPUTS, edgeHolds as crashEdgeHolds, enumerate as crashEnumerate, multiplierOf as crashMultiplierOf, previousHash, result as crashResult } from "./crash.mjs";

// The seed of every round: the hash of Bitcoin block 952294.
export const SEED = "00000000000000000000a382760ff19cdb7f9f22147b9123f3e471fb3c6d129a";
export const RETURN = 0.98;

// The formula of Crash with a share of 0.98 instead of 0.99.
export const result = (hash, { seed = SEED, share = RETURN } = {}) => crashResult(hash, { seed, share });
export { previousHash };
export const multiplierOf = (n, share = RETURN) => crashMultiplierOf(n, share);
export const enumerate = (target, share = RETURN) => crashEnumerate(target, share);
export const edgeHolds = (target, share = RETURN) => crashEdgeHolds(target, share);
export { INPUTS };
