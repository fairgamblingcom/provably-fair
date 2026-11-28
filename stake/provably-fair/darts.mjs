// Stake Darts.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Darts".
// Reference cases: stake/audits/darts/02-rng/reference-cases.json.
import { floats, inputsPerIndex } from "./core.mjs";

export const DIFFICULTIES = ["easy", "medium", "hard", "expert"];
// The coloured ring is cut into 18 sectors of 20 degrees. Sector 0 starts at the top, and they run clockwise.
export const SECTORS = 18;

// Every board has the same five zones, from the centre outwards: the green bullseye, a blank zone, the low ring, the
// coloured ring and a blank zone up to the edge. Radii are given in thousandths of the board's width, so the edge is
// at 500. A zone runs from its radius up to the next one. In the coloured ring the sector decides: Y yellow, O orange,
// R red. Stake's documentation gives neither the radii nor the multipliers. Both are read from the game:
// stake/audits/darts/04-rtp-payouts/payouts.json.
export const BOARDS = {
  easy: {
    radii: { green: 0, blankInside: 62.5, low: 275, ring: 375, blankOutside: 450 },
    sectors: "YOYRYOYRYOYRYOYOYR",
    multipliers: { blank: 0.5, low: 0.8, yellow: 1.2, orange: 1.5, red: 2.7, green: 8.5 },
  },
  medium: {
    radii: { green: 0, blankInside: 50, low: 225, ring: 350, blankOutside: 400 },
    sectors: "YOYRYOYRYOYRYOYOYR",
    multipliers: { blank: 0.4, low: 0.6, yellow: 1.3, orange: 3.1, red: 6, green: 16 },
  },
  hard: {
    radii: { green: 0, blankInside: 30, low: 200, ring: 330, blankOutside: 375 },
    sectors: "YOYOYRYOYOYRYOYOYR",
    multipliers: { blank: 0.2, low: 0.5, yellow: 2.5, orange: 3.6, red: 8.8, green: 63 },
  },
  expert: {
    radii: { green: 0, blankInside: 10, low: 250, ring: 355, blankOutside: 375 },
    sectors: "YOYYRYYOYYOYYRYYOY",
    multipliers: { blank: 0.1, low: 0.5, yellow: 4.8, orange: 9.6, red: 42, green: 500 },
  },
};
const COLOURS = { Y: "yellow", O: "orange", R: "red" };

// The zone of a dart at `distance` (0 centre, 0.5 edge) and `rotation` (0 top, 0.5 bottom, clockwise).
export function zoneOf(difficulty, rotation, distance) {
  const { radii, sectors } = BOARDS[difficulty];
  const r = distance * 1000;
  if (r < radii.blankInside) return "green";
  if (r < radii.low) return "blank";
  if (r < radii.ring) return "low";
  if (r < radii.blankOutside) return COLOURS[sectors[Math.floor(rotation * SECTORS)]];
  return "blank";
}

// Two floats: the first is the rotation, the second gives the distance as sqrt(float) / 2. Eight bytes from round 0.
export function result(serverSeed, clientSeed, nonce, { difficulty }) {
  const [rotation, raw] = floats(serverSeed, clientSeed, nonce, 2);
  const distance = Math.sqrt(raw) / 2;
  const zone = zoneOf(difficulty, rotation, distance);
  return { floats: [rotation, raw], rotation, distance, zone, multiplier: BOARDS[difficulty].multipliers[zone] };
}

const INPUTS = 2n ** 32n;
const toNumber = (numerator, denominator) => Number((numerator * 10n ** 30n) / denominator) / 1e30;

// Exact chance of every zone and exact RTP of one difficulty. A dart lies inside radius R when the float is below
// (R / 500)², counted in whole floats. The sector comes from the other float, so the two chances multiply.
export function enumerate({ difficulty }) {
  const { radii, sectors, multipliers } = BOARDS[difficulty];
  // Radii have one decimal at most: (R / 500)² = (10R)² / 25,000,000.
  const inside = (radius) => {
    const tenths = BigInt(Math.round(radius * 10));
    return (tenths * tenths * INPUTS + 25_000_000n - 1n) / 25_000_000n;
  };
  const edges = [0n, inside(radii.blankInside), inside(radii.low), inside(radii.ring), inside(radii.blankOutside), INPUTS];
  const band = (i) => edges[i + 1] - edges[i];
  const perSector = inputsPerIndex(SECTORS);
  const bySector = { Y: 0n, O: 0n, R: 0n };
  [...sectors].forEach((colour, i) => (bySector[colour] += perSector[i]));
  // Every weight is a share of 2^64 pairs of floats.
  const weights = {
    blank: (band(1) + band(4)) * INPUTS,
    low: band(2) * INPUTS,
    yellow: band(3) * bySector.Y,
    orange: band(3) * bySector.O,
    red: band(3) * bySector.R,
    green: band(0) * INPUTS,
  };
  const pairs = INPUTS * INPUTS;
  let tenths = 0n;
  const zones = Object.entries(weights).map(([zone, weight]) => {
    tenths += weight * BigInt(Math.round(multipliers[zone] * 10));
    return { zone, multiplier: multipliers[zone], chance: toNumber(weight, pairs) };
  });
  return { difficulty, zones, sectors: { yellow: [...sectors].filter((s) => s === "Y").length, orange: [...sectors].filter((s) => s === "O").length, red: [...sectors].filter((s) => s === "R").length }, rtp: toNumber(tenths, pairs * 10n) };
}

export { inputsPerIndex };
