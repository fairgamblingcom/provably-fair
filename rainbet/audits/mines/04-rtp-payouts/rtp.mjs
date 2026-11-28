// Computes the exact RTP of every grid, number of mines and cash-out; writes enumeration.json and rtp-by-config.csv. Usage: node rainbet/audits/mines/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(new URL("../", import.meta.url));
const GRIDS = [25, 36, 49, 64], EDGE = 0.96, CAP = 1_000_000;
const C = (n, k) => { let r = 1n; for (let i = 1n; i <= BigInt(k); i++) r = (r * (BigInt(n) - BigInt(k) + i)) / i; return r; };
// The multiplier after k safe tiles: 0.96 × C(n, k) / C(n − m, k). The chance of k safe tiles: C(n − m, k) / C(n, k).
const multiplier = (n, m, k) => (EDGE * Number(C(n, k))) / Number(C(n - m, k));
const survive = (n, m, k) => Number(C(n - m, k)) / Number(C(n, k));

// Exact RTP of every plan: grid n, m mines from 1 to n − 1, cash out after k safe tiles. The game pays out at once
// when the multiplier reaches 1,000,000×, so every plan from the first capped step on returns the RTP of that step.
const rows = [];
for (const n of GRIDS) for (let m = 1; m <= n - 1; m++) {
  let capped = null;
  for (let k = 1; k <= n - m; k++) {
    const unc = multiplier(n, m, k);
    let rtp, paid;
    if (capped) ({ rtp, paid } = capped);
    else if (unc >= CAP) { paid = CAP; rtp = survive(n, m, k) * CAP; capped = { rtp, paid, k }; }
    else { paid = unc; rtp = survive(n, m, k) * unc; }
    rows.push({ grid: n, mines: m, picks: k, multiplier: unc, paid, cappedAtPick: capped ? capped.k : null, rtp });
  }
}
writeFileSync(`${audit}04-rtp-payouts/rtp-by-config.csv`, "grid,mines,picks,multiplierWithoutCap,multiplierPaid,cappedAtPick,rtp\n" + rows.map((r) => [r.grid, r.mines, r.picks, r.multiplier, r.paid, r.cappedAtPick ?? "", r.rtp].join(",")).join("\n") + "\n");
const below = rows.filter((r) => r.rtp < EDGE - 1e-12);
const worst = Object.fromEntries(GRIDS.map((n) => { const w = rows.filter((r) => r.grid === n).reduce((a, b) => (b.rtp < a.rtp ? b : a)); return [n, { rtp: w.rtp, mines: w.mines, cappedAtPick: w.cappedAtPick, plansBelow96: below.filter((r) => r.grid === n).length }]; }));
writeFileSync(`${audit}04-rtp-payouts/enumeration.json`, JSON.stringify({ plans: rows.length, plansAt96: rows.length - below.length, plansBelow96: below.length, worstByGrid: worst }, null, 2) + "\n");
console.log(`enumeration       ${rows.length} plans: 96.0000% before the cap; ${below.length} plans below 96% because of the 1,000,000x cap, worst ` + GRIDS.map((n) => `${n} tiles ${(worst[n].rtp * 100).toFixed(2)}%`).join(", "));
