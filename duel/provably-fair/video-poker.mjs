// Duel Video Poker (Jacks or Better).
// Specification: duel/docs/provably-fair-2026-11-24.md, "Calculation Code of the Verifier", section "Video Poker".
import { CARDS, rankOf } from "./cards.mjs";
import { shuffled } from "./shuffle.mjs";

// The 52 cards in the order 2D, 2H, 2S, 2C, … AC are shuffled as in Mines; positions 0 to 4 are the first hand,
// positions 5 to 9 replace the discarded cards from left to right.
export const deck = (serverSeed, clientSeed, nonce) => shuffled(serverSeed, clientSeed, nonce, 52).map((p) => CARDS[p]);
export function play(serverSeed, clientSeed, nonce, hold) {
  const d = deck(serverSeed, clientSeed, nonce);
  const dealt = d.slice(0, 5);
  let next = 5;
  const final = dealt.map((c, i) => (hold.includes(i) ? c : d[next++]));
  return { dealt, final };
}

const v = (c) => ({ J: 11, Q: 12, K: 13, A: 14 })[rankOf(c)] ?? Number(rankOf(c));
export const PAYS = { "Royal Flush": 813, "Straight Flush": 58, "4 of a Kind": 26, "Full House": 9, "Flush": 6, "Straight": 4, "3 of a Kind": 3, "2 Pairs": 2, "Pair of Jacks or Better": 1 };
export function category(hand) {
  const r = hand.map(v).sort((a, b) => a - b);
  const counts = Object.values(r.reduce((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {})).sort((a, b) => b - a);
  const flush = new Set(hand.map((c) => c.slice(-1))).size === 1;
  const straight = counts[0] === 1 && (r[4] - r[0] === 4 || r.join() === "2,3,4,5,14");
  if (straight && flush) return r[0] === 10 ? "Royal Flush" : "Straight Flush";
  if (counts[0] === 4) return "4 of a Kind";
  if (counts[0] === 3 && counts[1] === 2) return "Full House";
  if (flush) return "Flush";
  if (straight) return "Straight";
  if (counts[0] === 3) return "3 of a Kind";
  if (counts[0] === 2 && counts[1] === 2) return "2 Pairs";
  if (counts[0] === 2 && r.some((x, i) => x >= 11 && r.indexOf(x) !== r.lastIndexOf(x))) return "Pair of Jacks or Better";
  return null;
}

// Exact RTP with the best hold on every one of the 2,598,960 first hands. For every set X of up to five cards,
// T[X] is the sum of the payouts of all 5-card hands that contain X. Holding H and discarding D, the draw gives every
// hand that contains H and none of D, so its total is the sum over S ⊆ D of (−1)^|S| T[H ∪ S].
// pays: [royal flush, straight flush, 4 of a kind, full house, flush, straight, 3 of a kind, 2 pairs, jacks or better].
export function optimalRtp(pays) {
  const C = Array.from({ length: 53 }, () => new Float64Array(6));
  for (let n = 0; n <= 52; n++) { C[n][0] = 1; for (let k = 1; k <= 5; k++) C[n][k] = n === 0 ? 0 : C[n - 1][k - 1] + C[n - 1][k]; }
  const T = [0, 1, 2, 3, 4, 5].map((k) => new Float64Array(C[52][k]));
  const pay = (h) => {
    const rk = h.map((c) => c >> 2), st = h.map((c) => c & 3);
    const cnt = new Array(13).fill(0); for (const r of rk) cnt[r] += 1;
    const groups = cnt.filter((x) => x).sort((a, b) => b - a);
    const flush = st.every((s) => s === st[0]);
    const sorted = [...rk].sort((a, b) => a - b);
    const straight = groups[0] === 1 && (sorted[4] - sorted[0] === 4 || sorted.join() === "0,1,2,3,12");
    if (straight && flush) return sorted[0] === 8 ? pays[0] : pays[1];
    if (groups[0] === 4) return pays[2];
    if (groups[0] === 3 && groups[1] === 2) return pays[3];
    if (flush) return pays[4];
    if (straight) return pays[5];
    if (groups[0] === 3) return pays[6];
    if (groups[0] === 2 && groups[1] === 2) return pays[7];
    if (groups[0] === 2 && cnt.some((x, r) => x === 2 && r >= 9)) return pays[8];
    return 0;
  };
  const idx = (h, mask) => { let i = 0, k = 0; for (let b = 0; b < 5; b++) if (mask & (1 << b)) { k += 1; i += C[h[b]][k]; } return i; };
  const size = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1) + ((m >> 4) & 1);
  const hands = [];
  for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) for (let d = c + 1; d < 52; d++) for (let e = d + 1; e < 52; e++) {
    const h = [a, b, c, d, e];
    const p = pay(h);
    if (p) for (let m = 0; m < 32; m++) T[size(m)][idx(h, m)] += p;
  }
  const sub = new Float64Array(32);
  let total = 0;
  let n = 0;
  for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) for (let d = c + 1; d < 52; d++) for (let e = d + 1; e < 52; e++) {
    const h = [a, b, c, d, e];
    for (let m = 0; m < 32; m++) sub[m] = T[size(m)][idx(h, m)];
    let best = 0;
    for (let hold = 0; hold < 32; hold++) {
      const disc = 31 & ~hold;
      let s = 0;
      for (let S = disc; ; S = (S - 1) & disc) { s += (size(S) & 1 ? -1 : 1) * sub[hold | S]; if (S === 0) break; }
      const ev = s / C[47][5 - size(hold)];
      if (ev > best) best = ev;
    }
    total += best;
    n += 1;
  }
  return total / n;
}
