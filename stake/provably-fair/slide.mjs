// Stake Slide.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Slide", which refers to a seeding thread on BitcoinTalk.
// The formula here reproduces the rounds on file: stake/audits/slide/02-rng/reference-cases.json.
import { INPUTS, edgeHolds as crashEdgeHolds, enumerate as crashEnumerate, multiplierOf as crashMultiplierOf, previousHash, result as crashResult, stepsBack } from "./crash.mjs";

// The salt of every round: the hash of Bitcoin block 650,200, as the bet record shows it under "Seed".
export const SEED = "00000000000000000000644330e1340fc6e894a95c37060bdd180ed11d068944";
export const RETURN = 0.98;

// The formula of Crash with a share of 0.98 instead of 0.99.
export const result = (hash, { seed = SEED, share = RETURN } = {}) => crashResult(hash, { seed, share });
export { previousHash, stepsBack };
export const multiplierOf = (n, share = RETURN) => crashMultiplierOf(n, share);
export const enumerate = (target, share = RETURN) => crashEnumerate(target, share);
export const edgeHolds = (target, share = RETURN) => crashEdgeHolds(target, share);
export { INPUTS };
