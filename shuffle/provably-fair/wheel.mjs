// Shuffle Wheel.
// Specification: Shuffle's help article "Provably Fair - Game Events", section "Wheel"
// (https://help.shuffle.com/en/articles/9286069-provably-fair-game-events, read 2026-11-20).
// Reference cases: shuffle/audits/wheel/02-rng/reference-cases.json.
import { bytesToFloat, hmacSha256 } from "./core.mjs";

export const SEGMENTS = [10, 20, 30, 40, 50];
export const RISKS = ["low", "medium", "high"];

// Multiplier of every segment, by segment count and risk. Index 0 is the segment for the smallest floats.
// Source: the table WHEEL_MULTIPLIERS in Shuffle's client library (the code behind
// https://shuffle.com/provably-fair/verify), read 2026-07-23. Low repeats one block of ten segments, high pays on
// the last segment only, medium is a separate row per segment count.
const LOW = [1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0];
const low = (segments) => Array.from({ length: segments }, (_, i) => LOW[i % 10]);
const high = (segments, top) => Array.from({ length: segments }, (_, i) => (i === segments - 1 ? top : 0));
export const MULTIPLIERS = {
  10: {
    low: low(10),
    medium: [0, 1.9, 0, 1.5, 0, 2, 0, 1.5, 0, 3],
    high: high(10, 9.9),
  },
  20: {
    low: low(20),
    medium: [1.5, 0, 2, 0, 1.8, 0, 2, 0, 2, 0, 1.5, 0, 2, 0, 2, 0, 3, 0, 2, 0],
    high: high(20, 19.8),
  },
  30: {
    low: low(30),
    medium: [1.5, 0, 2, 0, 1.5, 0, 2, 0, 3, 0, 1.7, 0, 1.5, 0, 2, 0, 1.5, 0, 2, 0, 1.5, 0, 2, 0, 4, 0, 1.5, 0, 2, 0],
    high: high(30, 29.7),
  },
  40: {
    low: low(40),
    medium: [
      2, 0, 1.5, 0, 3, 0, 2, 0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 2, 0, 1.5, 0,
      1.6, 0, 1.5, 0, 3, 0, 2, 0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 2, 0, 1.5, 0,
    ],
    high: high(40, 39.6),
  },
  50: {
    low: low(50),
    medium: [
      1.5, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 1.5, 0,
      2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 1.5, 0, 2, 0, 1.5, 0, 5, 0, 1.5, 0, 2, 0, 1.5, 0,
    ],
    high: high(50, 49.5),
  },
};

// Settings are { segments, risk }. The risk only selects the table, the segment depends on the segment count alone.
export const multiplier = ({ segments, risk }, segment) => MULTIPLIERS[segments][risk][segment];

// Shuffle's code calls generateFloats with count 1 and a cursor whose value the article does not state. The float
// of the article's own example is the one at cursor 0, so this reads the first four bytes of round 0.
export function result(serverSeed, clientSeed, nonce, settings) {
  const message = `${clientSeed}:${nonce}:0`;
  const digest = hmacSha256(serverSeed, message);
  const bytes = [...digest.subarray(0, 4)];
  const float = bytesToFloat(bytes);
  const segment = Math.floor(float * settings.segments);
  return { message, digestHex: digest.toString("hex"), bytes, float, segment, multiplier: settings.risk ? multiplier(settings, segment) : undefined };
}

// How many of the 2^32 possible four-byte inputs produce each segment. None of the five segment counts divides 2^32,
// so some segments get one input more than others.
const INPUTS = 2n ** 32n;
export function inputsPerSegment(segments) {
  const counts = new Array(segments);
  let previous = 0n;
  for (let o = 1; o <= segments; o++) {
    const edge = (BigInt(o) * INPUTS + BigInt(segments) - 1n) / BigInt(segments);
    counts[o - 1] = Number(edge - previous);
    previous = edge;
  }
  return counts;
}

// Exact chance of a payout and exact RTP of one setting, counted over all 2^32 inputs. The multipliers have at most
// two decimals, so the sum is taken in hundredths and stays an exact integer.
export function enumerate(settings, counts = inputsPerSegment(settings.segments)) {
  const table = MULTIPLIERS[settings.segments][settings.risk];
  let winningSegments = 0;
  let winningInputs = 0;
  let returnedHundredths = 0;
  let squaredHundredths = 0;
  for (let s = 0; s < settings.segments; s++) {
    const hundredths = Math.round(table[s] * 100);
    if (hundredths > 0) {
      winningSegments += 1;
      winningInputs += counts[s];
    }
    returnedHundredths += counts[s] * hundredths;
    squaredHundredths += counts[s] * hundredths * hundredths;
  }
  const inputs = Number(INPUTS);
  const rtp = returnedHundredths / (inputs * 100);
  return {
    ...settings,
    winningSegments,
    winningInputs,
    chance: winningInputs / inputs,
    maxMultiplier: Math.max(...table),
    rtp,
    variance: squaredHundredths / (inputs * 10000) - rtp * rtp,
  };
}
