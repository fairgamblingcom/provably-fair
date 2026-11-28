// Duel Blackjack.
// Specification: duel/docs/provably-fair-2026-11-24.md, "Calculation Code of the Verifier", section "Blackjack", for
// the cards (cards.mjs). The order of the cards and the rules are read from the game: see duel/audits/blackjack.
import { card, rankOf } from "./cards.mjs";

const value = (r) => (r === "A" ? 11 : ["J", "Q", "K"].includes(r) ? 10 : Number(r));
export function total(hand) {
  let t = hand.reduce((a, r) => a + value(r), 0);
  let aces = hand.filter((r) => r === "A").length;
  while (t > 21 && aces) { t -= 10; aces -= 1; }
  return { total: t, soft: aces > 0 };
}
const natural = (hand) => hand.length === 2 && total(hand).total === 21;

// One hand without a split. Cursor 0 player, 1 dealer up card, 2 player, 3 dealer hole card, then the player's cards
// in the order of the actions, then the dealer's. The dealer stands on every 17 and draws only when the player stands
// on a live hand. actions: "hit", "stand", "double".
export function play(serverSeed, clientSeed, nonce, actions) {
  let cursor = 0;
  const next = () => rankOf(card(serverSeed, clientSeed, nonce, cursor++));
  const player = [next()];
  const dealer = [next()];
  player.push(next());
  dealer.push(next());
  let stake = 1;
  if (!natural(player) && !natural(dealer)) {
    for (const a of actions) {
      if (a === "hit") player.push(next());
      if (a === "double") { stake = 2; player.push(next()); }
      if (total(player).total >= 21 || a === "stand" || a === "double") break;
    }
    if (total(player).total <= 21) while (total(dealer).total < 17) dealer.push(next());
  }
  const p = total(player).total;
  const d = total(dealer).total;
  let returned;
  if (natural(player)) returned = natural(dealer) ? 1 : 2.5;
  else if (natural(dealer) || p > 21) returned = 0;
  else if (d > 21 || p > d) returned = 2 * stake;
  else returned = p === d ? stake : 0;
  return { player, dealer, stake, returned, cardsUsed: cursor };
}

// Exact expected value per unit of the main bet with the best play, infinite deck. Rules as options: the dealer
// stands on soft 17 and peeks for blackjack, blackjack pays 3:2, double on any first two cards, one split, split aces
// get one card each. das: double after a split.
const P = Object.fromEntries(["2", "3", "4", "5", "6", "7", "8", "9", "A"].map((r) => [r, 1 / 13]));
P["10"] = 4 / 13;
const RANKS = Object.keys(P);

export function dealerFinal(up, excludeHole) {
  const out = { 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, bust: 0 };
  const add = (hand, p) => {
    const { total: t } = total(hand);
    if (t > 21) out.bust += p;
    else if (t >= 17) out[t] += p;
    else for (const r of RANKS) add([...hand, r], p * P[r]);
  };
  const norm = 1 - (excludeHole ? P[excludeHole] : 0);
  for (const r of RANKS) if (r !== excludeHole) add([up, r], P[r] / norm);
  return out;
}

export function expectedValue({ das = false, perUp = null } = {}) {
  let ev = 0;
  for (const up of RANKS) {
    const peekOut = up === "A" ? "10" : up === "10" ? "A" : null;
    const pDealerBJ = peekOut ? P[peekOut] : 0;
    const dist = dealerFinal(up, peekOut);
    const standEV = (t) => (t > 21 ? -1 : dist.bust + [17, 18, 19, 20, 21].reduce((s, d) => s + dist[d] * (t > d ? 1 : t === d ? 0 : -1), 0));
    const memo = new Map();
    const best = (hand, canDouble) => {
      const key = `${[...hand].sort().join(",")}|${canDouble}`;
      if (memo.has(key)) return memo.get(key);
      const t = total(hand).total;
      let v;
      if (t > 21) v = -1;
      else {
        const stand = standEV(t);
        let hit = -Infinity;
        if (t < 21) hit = RANKS.reduce((s, r) => s + P[r] * best([...hand, r], false), 0);
        let dbl = -Infinity;
        if (canDouble) dbl = 2 * RANKS.reduce((s, r) => s + P[r] * standEV(total([...hand, r]).total), 0);
        v = Math.max(stand, hit, dbl);
      }
      memo.set(key, v);
      return v;
    };
    let evUp = 0;
    for (const a of RANKS) for (const b of RANKS) {
      const p = P[a] * P[b];
      const hand = [a, b];
      let v;
      if (natural(hand)) v = 1.5;
      else {
        v = best(hand, true);
        if (a === b) {
          const splitHand = a === "A"
            ? RANKS.reduce((s, r) => s + P[r] * standEV(total(["A", r]).total), 0)
            : RANKS.reduce((s, r) => s + P[r] * best([a, r], das), 0);
          v = Math.max(v, 2 * splitHand);
        }
      }
      evUp += p * v;
    }
    const pPlayerBJ = (1 / 13) * (4 / 13) * 2;
    const evWithPeek = pDealerBJ * (-1) + (1 - pDealerBJ) * evUp;
    if (perUp) perUp[up] = evWithPeek + pDealerBJ * pPlayerBJ;
    ev += P[up] * evWithPeek + P[up] * pDealerBJ * pPlayerBJ;
  }
  return ev;
}

// A hand that is split. After the split the main hand gets the next card, then the second hand, and the main hand is
// played first. actions apply to the hand in play: "hit", "stand", "double"; a hand ends on stand, double, 21 or a
// bust. Read from hand 50 of the second session, whose record names the hands "Main Hand" and "Second Hand".
export function playSplit(serverSeed, clientSeed, nonce, actions) {
  let cursor = 0;
  const next = () => rankOf(card(serverSeed, clientSeed, nonce, cursor++));
  const first = next();
  const dealer = [next()];
  const second = next();
  dealer.push(next());
  const hands = [{ cards: [second], stake: 1 }, { cards: [first], stake: 1 }];
  hands[0].cards.push(next());
  hands[1].cards.push(next());
  let h = 0;
  for (const a of actions) {
    const hand = hands[h];
    if (a === "hit" || a === "double") hand.cards.push(next());
    if (a === "double") hand.stake = 2;
    if (a === "stand" || a === "double" || total(hand.cards).total >= 21) h += 1;
    if (h > 1) break;
  }
  if (hands.some((x) => total(x.cards).total <= 21)) while (total(dealer).total < 17) dealer.push(next());
  const d = total(dealer).total;
  for (const x of hands) {
    const p = total(x.cards).total;
    x.returned = p > 21 ? 0 : d > 21 || p > d ? 2 * x.stake : p === d ? x.stake : 0;
  }
  return { main: hands[0].cards, second: hands[1].cards, dealer, stake: hands[0].stake + hands[1].stake, returned: hands[0].returned + hands[1].returned, cardsUsed: cursor };
}

// The side bets, on the player's first two cards and the dealer's up card, with suits (cards.mjs lists them as "7S").
// The multipliers are the total return, as the game shows them and as the balances of the second session confirm.
const suitOf = (c) => c.slice(-1);
const red = (c) => ["D", "H"].includes(suitOf(c));
export function perfectPairs(c1, c2) {
  if (rankOf(c1) !== rankOf(c2)) return { name: null, multiplier: 0 };
  if (suitOf(c1) === suitOf(c2)) return { name: "Perfect Pair", multiplier: 27 };
  if (red(c1) === red(c2)) return { name: "Colored Pair", multiplier: 11 };
  return { name: "Mixed Pair", multiplier: 7 };
}
const ORDER = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
export function twentyOnePlusThree(c1, c2, c3) {
  const cs = [c1, c2, c3];
  const flush = cs.every((c) => suitOf(c) === suitOf(c1));
  const ranks = cs.map(rankOf);
  const trips = ranks.every((r) => r === ranks[0]);
  const idx = ranks.map((r) => ORDER.indexOf(r)).sort((a, b) => a - b);
  const straight = !trips && new Set(idx).size === 3 && (idx[2] - idx[0] === 2 || (idx.join() === "0,1,12"));
  if (trips && flush) return { name: "Suited Trips", multiplier: 6304 / 52 };
  if (straight && flush) return { name: "Straight Flush", multiplier: 53 };
  if (trips) return { name: "Three of a Kind", multiplier: 32 };
  if (straight) return { name: "Straight", multiplier: 12 };
  if (flush) return { name: "Flush", multiplier: 5 };
  return { name: null, multiplier: 0 };
}
