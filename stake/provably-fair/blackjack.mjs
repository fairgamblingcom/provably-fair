// Stake Blackjack.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Blackjack, Hilo & Baccarat".
// Reference cases: stake/audits/blackjack/02-rng/reference-cases.json.
import { CARDS, byteStream, bytesToFloat, inputsPerIndex } from "./core.mjs";

// A hand can draw up to 52 cards from the seed: card = floor(float × 52), from an unlimited number of decks.
export const MAX_CARDS = 52;
// The value of a card: two to ten their number, the pictures 10, the ace 11 or 1.
export const valueOf = (index) => {
  const rank = Math.floor(index / 4);
  return rank === 12 ? 11 : rank >= 8 ? 10 : rank + 2;
};
// The best total of a hand and whether an ace still counts as 11 in it ("soft").
export function total(cards) {
  let sum = cards.reduce((s, card) => s + valueOf(card), 0);
  let aces = cards.filter((card) => valueOf(card) === 11).length;
  while (sum > 21 && aces > 0) {
    sum -= 10;
    aces -= 1;
  }
  return { sum, soft: aces > 0 };
}
const isBlackjack = (cards) => cards.length === 2 && total(cards).sum === 21;

// The cards of a round in the order they are drawn.
export function result(serverSeed, clientSeed, nonce, count = MAX_CARDS) {
  const stream = byteStream(serverSeed, clientSeed, nonce);
  const indexes = Array.from({ length: count }, () => Math.floor(bytesToFloat([stream.next().value, stream.next().value, stream.next().value, stream.next().value]) * 52));
  return { indexes, cards: indexes.map((i) => CARDS[i]) };
}

// Plays one round. Cards 1 and 2 go to the player, card 3 is the dealer's open card and card 4 the dealer's hidden
// card. Every further card is taken in the order it is needed: after a split one card for each of the two hands,
// then the player's hits hand by hand, then the dealer's draws.
//   actions: the player's decisions in order: "hit", "stand", "double", "split". A hand that reaches 21 or busts needs
//            no "stand". Split aces get one card each and cannot be played on.
//   insurance: whether the player takes insurance when the dealer's open card is an ace (half the bet, pays 2 to 1).
// Rules as observed: the dealer stands on every 17, also on a soft one; with an ace or a ten-value card open the
// dealer checks for blackjack before the player acts; a blackjack pays 3 to 2; a split is allowed once.
// Returns the hands, the dealer's cards and what is paid back for a bet of 1 (stakes included).
export function play(indexes, actions, { insurance = false } = {}) {
  let next = 4;
  const draw = () => indexes[next++];
  const dealer = [indexes[2], indexes[3]];
  const hands = [{ cards: [indexes[0], indexes[1]], stake: 1, done: false, fromSplit: false }];
  let staked = 1;
  let paid = 0;
  const upValue = valueOf(dealer[0]);
  if (upValue === 11 && insurance) {
    staked += 0.5;
    if (isBlackjack(dealer)) paid += 1.5;
  }
  const dealerBlackjack = isBlackjack(dealer);
  const playerBlackjack = isBlackjack(hands[0].cards);
  let dealerPlays = false;
  if (dealerBlackjack || playerBlackjack) {
    // The round ends at once. Blackjack against blackjack is a push.
    if (playerBlackjack && dealerBlackjack) paid += 1;
    else if (playerBlackjack) paid += 2.5;
    hands[0].done = true;
    hands[0].outcome = playerBlackjack && dealerBlackjack ? "push" : playerBlackjack ? "blackjack" : "lose";
  } else {
    const queue = [...actions];
    for (let h = 0; h < hands.length; h++) {
      const hand = hands[h];
      while (!hand.done) {
        if (total(hand.cards).sum >= 21) break;
        const action = queue.shift() ?? "stand";
        if (action === "split") {
          const second = { cards: [hand.cards[1]], stake: 1, done: false, fromSplit: true };
          hand.cards = [hand.cards[0], draw()];
          second.cards.push(draw());
          hand.fromSplit = true;
          hands.push(second);
          staked += 1;
          // Split aces get one card each and stand.
          if (valueOf(hand.cards[0]) === 11) hands.forEach((x) => (x.done = true));
        } else if (action === "double") {
          hand.stake = 2;
          staked += 1;
          hand.cards.push(draw());
          hand.done = true;
        } else if (action === "hit") {
          hand.cards.push(draw());
        } else {
          hand.done = true;
        }
      }
      hand.done = true;
    }
    dealerPlays = hands.some((hand) => total(hand.cards).sum <= 21);
    if (dealerPlays) while (total(dealer).sum < 17) dealer.push(draw());
    const d = total(dealer).sum;
    for (const hand of hands) {
      const p = total(hand.cards).sum;
      hand.outcome = p > 21 ? "lose" : d > 21 || p > d ? "win" : p === d ? "push" : "lose";
      if (hand.outcome === "win") paid += 2 * hand.stake;
      if (hand.outcome === "push") paid += hand.stake;
    }
  }
  return {
    hands: hands.map((hand) => ({ cards: hand.cards.map((i) => CARDS[i]), total: total(hand.cards).sum, soft: total(hand.cards).soft, stake: hand.stake, outcome: hand.outcome })),
    dealer: { cards: dealer.map((i) => CARDS[i]), total: total(dealer).sum, holeShown: dealerPlays || dealerBlackjack || playerBlackjack },
    staked,
    paid,
    cardsUsed: next,
  };
}

export { inputsPerIndex };

// The return of the game when the player always makes the decision with the highest expected value. Cards come from
// unlimited decks, so each of the ranks two to nine and the ace has the chance 1/13 and a ten-value card 4/13 at
// every draw. Rules:
//   dealerHitsSoft17  false as observed for hard totals; a soft 17 of the dealer did not occur in the session
//   resplit           false: a second split was never on offer in the session
// Fixed: blackjack pays 3 to 2, double on any first two cards and after a split, split aces get one card each,
// 21 after a split is not a blackjack, no surrender, the dealer checks for blackjack with an ace or a ten open, and
// insurance is not taken (it returns less than it costs).
export function enumerate({ dealerHitsSoft17 = false } = {}) {
  const VALUES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const chance = (v) => (v === 10 ? 4 / 13 : 1 / 13);
  const add = (sum, soft, v) => {
    let s = sum + v;
    let aces = (soft ? 1 : 0) + (v === 11 ? 1 : 0);
    while (s > 21 && aces > 0) {
      s -= 10;
      aces -= 1;
    }
    return [s, aces > 0];
  };
  // The dealer's final totals from a given total: chance of 17, 18, 19, 20, 21 and of going bust (key 22).
  const dealerMemo = new Map();
  const dealerFrom = (sum, soft) => {
    const key = `${sum}${soft ? "s" : "h"}`;
    if (dealerMemo.has(key)) return dealerMemo.get(key);
    let out;
    if (sum > 21) out = { 22: 1 };
    else if (sum > 17 || (sum === 17 && !(soft && dealerHitsSoft17))) out = { [sum]: 1 };
    else {
      out = {};
      for (const v of VALUES) {
        const [s, sf] = add(sum, soft, v);
        for (const [t, p] of Object.entries(dealerFrom(s, sf))) out[t] = (out[t] ?? 0) + p * chance(v);
      }
    }
    dealerMemo.set(key, out);
    return out;
  };
  // The dealer's final totals for an open card, given that the dealer has no blackjack (already checked).
  const dealerFor = (up) => {
    const out = {};
    let norm = 0;
    for (const hole of VALUES) {
      if ((up === 11 && hole === 10) || (up === 10 && hole === 11)) continue;
      norm += chance(hole);
      const [s, sf] = add(up === 11 ? 11 : up, up === 11, hole);
      for (const [t, p] of Object.entries(dealerFrom(s, sf))) out[t] = (out[t] ?? 0) + p * chance(hole);
    }
    for (const t of Object.keys(out)) out[t] /= norm;
    return out;
  };
  const dealers = Object.fromEntries(VALUES.map((up) => [up, dealerFor(up)]));
  // Expected profit per unit staked of standing on a total.
  const stand = (sum, up) => {
    if (sum > 21) return -1;
    let ev = 0;
    for (const [t, p] of Object.entries(dealers[up])) ev += p * (Number(t) === 22 || sum > Number(t) ? 1 : sum === Number(t) ? 0 : -1);
    return ev;
  };
  const hitMemo = new Map();
  // Best of standing and hitting, from a total that can no longer be doubled or split.
  const best = (sum, soft, up) => {
    if (sum >= 21) return stand(sum, up);
    const key = `${sum}${soft ? "s" : "h"}${up}`;
    if (hitMemo.has(key)) return hitMemo.get(key);
    let hit = 0;
    for (const v of VALUES) {
      const [s, sf] = add(sum, soft, v);
      hit += chance(v) * (s > 21 ? -1 : best(s, sf, up));
    }
    const ev = Math.max(stand(sum, up), hit);
    hitMemo.set(key, ev);
    return ev;
  };
  const double = (sum, soft, up) => {
    let ev = 0;
    for (const v of VALUES) {
      const [s] = add(sum, soft, v);
      ev += chance(v) * 2 * stand(s, up);
    }
    return ev;
  };
  // A hand of two cards that cannot be split (any more): stand, hit or double.
  const twoCards = (a, b, up) => {
    const [sum, soft] = add(a === 11 ? 11 : a, a === 11, b);
    return Math.max(best(sum, soft, up), double(sum, soft, up));
  };
  // One hand after a split: the kept card plus one new card. Aces get one card and stand.
  const afterSplit = (v, up) => {
    let ev = 0;
    for (const second of VALUES) {
      const [sum] = add(v === 11 ? 11 : v, v === 11, second);
      ev += chance(second) * (v === 11 ? stand(sum, up) : twoCards(v, second, up));
    }
    return ev;
  };
  let total = 0;
  for (const up of VALUES) {
    const dealerBlackjack = up === 11 ? chance(10) : up === 10 ? chance(11) : 0;
    for (const a of VALUES) {
      for (const b of VALUES) {
        const weight = chance(up) * chance(a) * chance(b);
        const blackjack = (a === 11 && b === 10) || (a === 10 && b === 11);
        if (blackjack) {
          total += weight * (1 - dealerBlackjack) * 1.5;
          continue;
        }
        let ev = twoCards(a, b, up);
        if (a === b) ev = Math.max(ev, 2 * afterSplit(a, up));
        total += weight * ((1 - dealerBlackjack) * ev - dealerBlackjack);
      }
    }
  }
  return { dealerHitsSoft17, rtp: 1 + total, houseEdge: -total };
}
