// Duel Keno.
// Specification: duel/docs/provably-fair-2026-11-24.md, "Calculation Code of the Verifier", section "Keno". The
// multipliers are those the game loads from /api/v2/keno/config: duel/audits/keno/04-rtp-payouts/multipliers.json.
import { shuffled } from "./shuffle.mjs";

// The 40 numbers are shuffled as in Mines; the first 10 positions plus one are the drawn numbers, in that order.
export const drawn = (serverSeed, clientSeed, nonce) => shuffled(serverSeed, clientSeed, nonce, 40).slice(0, 10).map((p) => p + 1);
export const hits = (picked, numbers) => picked.filter((n) => numbers.includes(n)).length;
const choose = (n, k) => {
  if (k < 0 || k > n) return 0;
  let c = 1;
  for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1);
  return c;
};
export const hitChance = (p, h) => (choose(10, h) * choose(30, p - h)) / choose(40, p);
export const rtp = (row) => row.reduce((sum, m, h) => sum + hitChance(row.length - 1, h) * Number(m), 0);
