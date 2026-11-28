// Duel Plinko.
// Specification: duel/docs/provably-fair-2026-11-24.md, "Calculation Code of the Verifier", section "Plinko".
// The payout tables are those Duel's game loads from /api/v2/games/plinko/config: duel/audits/plinko/04-rtp-payouts.
// Reference cases: duel/audits/plinko/02-rng/reference-cases.json.
import { hmacHex } from "./core.mjs";

// One HMAC per row, message "clientSeed:nonce:row": the ball goes right when the first 32 bits are odd. The bucket is
// the number of steps to the right, 0 to rows.
export function result(serverSeed, clientSeed, nonce, rows) {
  let bucket = 0;
  for (let cursor = 0; cursor < rows; cursor++) bucket += parseInt(hmacHex(serverSeed, `${clientSeed}:${nonce}:${cursor}`).slice(0, 8), 16) % 2;
  return { bucket };
}
const choose = (n, k) => {
  let c = 1;
  for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1);
  return c;
};
export const bucketChance = (rows, k) => choose(rows, k) / 2 ** rows;
export const rtp = (table, rows) => table.reduce((sum, m, k) => sum + bucketChance(rows, k) * Number(m), 0);
