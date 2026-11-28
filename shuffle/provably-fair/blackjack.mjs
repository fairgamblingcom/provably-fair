// Shuffle Blackjack.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Game Events", section "Blackjack". The rules of play and
// the side bets are not in the documentation. They are taken from Shuffle's client code (the class Blackjack in the
// scripts of https://shuffle.com/games/originals/blackjack, read 2026-11-23) and checked against the session.
// Reference cases: shuffle/audits/blackjack/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
const SUITS = ["♦", "♥", "♠", "♣"]; // cards 0 and 1 of a rank are red, as Shuffle's verifier shows them
export const rankOf = (index) => RANKS[index >> 2];
export const suitOf = (index) => index % 4;
export const isRed = (index) => index % 4 < 2;
export const nameOf = (index) => SUITS[index % 4] + RANKS[index >> 2];
export const valueOf = (index) => (rankOf(index) === "A" ? 11 : Math.min(10, (index >> 2) + 2));

// The best total of a hand: aces count 11 until the hand would go over 21.
export function total(cards) {
  let sum = cards.reduce((s, c) => s + valueOf(c), 0);
  let aces = cards.filter((c) => rankOf(c) === "A").length;
  while (sum > 21 && aces > 0) {
    sum -= 10;
    aces -= 1;
  }
  return sum;
}
const isBlackjack = (cards) => cards.length === 2 && total(cards) === 21;
const tenValue = (c) => ["10", "J", "Q", "K"].includes(rankOf(c));
export const canSplit = (cards) => cards.length === 2 && (rankOf(cards[0]) === rankOf(cards[1]) || (tenValue(cards[0]) && tenValue(cards[1])));

// The cards of a round: card = floor(float × 52), from an unlimited deck, in the order they are dealt.
export const cards = (serverSeed, clientSeed, nonce, count = 52) => floats(serverSeed, clientSeed, nonce, count).map((f) => Math.floor(f * 52));

// Plays one round. The deal is player, dealer, player, dealer: cards 1 and 3 go to the player, card 2 is the dealer's
// open card and card 4 the hidden card. Every further card is taken in the order it is needed: after a split one card
// for the first hand, then one for the second, then the hits of the first hand, then of the second, then the dealer's
// draws. The dealer draws below 17 and stands on every 17.
//   actions: the decisions in order, "hit", "stand", "double", "split".
export function play(deck, actions) {
  let next = 4;
  const dealer = [deck[1], deck[3]];
  const hands = [{ cards: [deck[0], deck[2]], doubled: false, done: false }];
  const queue = [...actions];
  let split = false;
  const settle = () => {
    const playerLeft = hands.some((h) => total(h.cards) <= 21) && !(hands.length === 1 && isBlackjack(hands[0].cards));
    if (playerLeft && !isBlackjack(dealer)) while (total(dealer) < 17) dealer.push(deck[next++]);
    return outcome(hands, dealer, split);
  };
  if (isBlackjack(hands[0].cards) || isBlackjack(dealer)) return settle();
  for (let h = 0; h < hands.length; h++) {
    const hand = hands[h];
    while (!hand.done && total(hand.cards) < 21) {
      const action = queue.shift();
      if (action === undefined) throw new Error("the actions end while a hand is open");
      if (action === "split") {
        if (split || !canSplit(hand.cards)) throw new Error("split not allowed");
        split = true;
        hands.push({ cards: [hand.cards.pop()], doubled: false, done: false });
        hand.cards.push(deck[next++]);
        hands[1].cards.push(deck[next++]);
      } else if (action === "double") {
        if (hand.cards.length !== 2) throw new Error("double not allowed");
        hand.doubled = true;
        hand.cards.push(deck[next++]);
        hand.done = true;
      } else if (action === "hit") hand.cards.push(deck[next++]);
      else hand.done = true;
    }
  }
  return settle();
}

// What every hand returns per unit of its stake, as in Shuffle's client code: a blackjack 2.5 (not after a split), a
// win 2, a push 1, a loss 0. After a split a hand of two cards with 21 is no blackjack.
export function outcome(hands, dealer, split) {
  const results = hands.map((hand) => {
    const mine = hand.cards;
    const pb = isBlackjack(mine);
    const db = isBlackjack(dealer);
    let multiplier;
    if (pb && !db && !split) multiplier = 2.5;
    else if (db && !pb) multiplier = 0;
    else if (db && pb) multiplier = 1;
    else if (total(mine) > 21) multiplier = 0;
    else if (total(dealer) > 21) multiplier = 2;
    else multiplier = total(mine) > total(dealer) ? 2 : total(mine) < total(dealer) ? 0 : 1;
    const stake = hand.doubled ? 2 : 1;
    return { cards: mine, stake, multiplier, outcome: multiplier === 2.5 ? "BLACKJACK" : multiplier === 2 ? "WIN" : multiplier === 1 ? "PUSH" : "LOSS" };
  });
  return { hands: results, dealer, stake: results.reduce((s, r) => s + r.stake, 0), returned: results.reduce((s, r) => s + r.stake * r.multiplier, 0) };
}

// The side bets, judged on the player's first two cards (after a split the first card of each hand) and the dealer's
// open card. What they return per unit staked, stake included, as in Shuffle's client code.
export const PERFECT_PAIRS = { PERFECT_PAIR: 26, COLORED_PAIR: 11, MIXED_PAIR: 7 };
export const TWENTY_ONE_PLUS_THREE = { SUITED_TRIPS: 101, STRAIGHT_FLUSH: 51, THREE_OF_A_KIND: 31, STRAIGHT: 11, FLUSH: 5 };
export function sideBets(dealerOpen, [a, b]) {
  let perfectPair = null;
  if (rankOf(a) === rankOf(b)) perfectPair = a === b ? "PERFECT_PAIR" : isRed(a) === isRed(b) ? "COLORED_PAIR" : "MIXED_PAIR";
  const order = { J: 11, Q: 12, K: 13, A: [14, 1] };
  const numbers = (c) => [order[rankOf(c)] ?? Number(rankOf(c))].flat();
  const n = [...numbers(a), ...numbers(b), ...numbers(dealerOpen)].sort((x, y) => x - y);
  const low = n.slice(0, 3);
  const high = n.slice(-3);
  const straight = (low[0] + 1 === low[1] && low[1] + 1 === low[2]) || (high[0] + 1 === high[1] && high[1] + 1 === high[2]);
  const flush = suitOf(a) === suitOf(b) && suitOf(b) === suitOf(dealerOpen);
  const trips = rankOf(a) === rankOf(b) && rankOf(b) === rankOf(dealerOpen);
  const twentyOnePlusThree = dealerOpen === a && a === b ? "SUITED_TRIPS" : flush && straight ? "STRAIGHT_FLUSH" : trips ? "THREE_OF_A_KIND" : straight ? "STRAIGHT" : flush ? "FLUSH" : null;
  return { perfectPair, twentyOnePlusThree };
}

// Exact RTP of the two side bets: all 52^3 combinations of the three cards are equally likely.
export function enumerateSideBets() {
  let pp = 0;
  let t = 0;
  for (let d = 0; d < 52; d++)
    for (let a = 0; a < 52; a++)
      for (let b = 0; b < 52; b++) {
        const s = sideBets(d, [a, b]);
        if (s.perfectPair) pp += PERFECT_PAIRS[s.perfectPair];
        if (s.twentyOnePlusThree) t += TWENTY_ONE_PLUS_THREE[s.twentyOnePlusThree];
      }
  return { perfectPairs: pp / 52 ** 3, twentyOnePlusThree: t / 52 ** 3 };
}

// The RTP of the main bet when every decision is the one with the highest expected value, for an unlimited deck.
// Rules from the client code: the dealer stands on every 17, a blackjack pays 3 to 2, a double is allowed on any two
// cards (also after a split), one split of two cards of the same rank or of two ten-value cards, a hand of 21 after a
// split is no blackjack, no surrender, insurance is not taken. Two rules are open and are parameters:
//   peek             whether the round ends at once when the dealer has a blackjack (true), or only after the player
//                    has played, with doubles and splits lost to it (false)
//   splitAcesOneCard whether split aces get one card each and stand (true) or are played like any hand (false)
export function enumerate({ peek = true, splitAcesOneCard = false, doubleAfterSplit = true } = {}) {
  // peek can also be "ace": the dealer checks for blackjack only with an ace open.
  const peeks = (up) => peek === true || (peek === "ace" && up === 11);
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
  const dealerMemo = new Map();
  const dealerFrom = (sum, soft) => {
    const key = `${sum}${soft ? "s" : "h"}`;
    if (dealerMemo.has(key)) return dealerMemo.get(key);
    let out;
    if (sum > 21) out = { 22: 1 };
    else if (sum >= 17) out = { [sum]: 1 };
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
  // The dealer's final totals for an open card. With peek: given no blackjack. Without: a blackjack is the total 99.
  const dealerFor = (up) => {
    const out = {};
    let norm = 0;
    for (const hole of VALUES) {
      const bj = (up === 11 && hole === 10) || (up === 10 && hole === 11);
      if (bj && peeks(up)) continue;
      norm += chance(hole);
      if (bj) {
        out[99] = (out[99] ?? 0) + chance(hole);
        continue;
      }
      const [s, sf] = add(up, up === 11, hole);
      for (const [t, p] of Object.entries(dealerFrom(s, sf))) out[t] = (out[t] ?? 0) + p * chance(hole);
    }
    for (const t of Object.keys(out)) out[t] /= norm;
    return out;
  };
  const dealers = Object.fromEntries(VALUES.map((up) => [up, dealerFor(up)]));
  const stand = (sum, up) => {
    if (sum > 21) return -1;
    let ev = 0;
    for (const [t, p] of Object.entries(dealers[up])) {
      const d = Number(t);
      ev += p * (d === 99 ? -1 : d === 22 || sum > d ? 1 : sum === d ? 0 : -1);
    }
    return ev;
  };
  const memo = new Map();
  const best = (sum, soft, up) => {
    if (sum >= 21) return stand(sum, up);
    const key = `${sum}${soft ? "s" : "h"}${up}`;
    if (memo.has(key)) return memo.get(key);
    let hit = 0;
    for (const v of VALUES) {
      const [s, sf] = add(sum, soft, v);
      hit += chance(v) * (s > 21 ? -1 : best(s, sf, up));
    }
    const ev = Math.max(stand(sum, up), hit);
    memo.set(key, ev);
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
  // Without peek a dealer blackjack takes the whole doubled stake. The stand function already counts it as a loss,
  // so a double loses 2 there, as it should.
  const twoCards = (a, b, up) => {
    const [sum, soft] = add(a, a === 11, b);
    return Math.max(best(sum, soft, up), double(sum, soft, up));
  };
  const afterSplit = (v, up) => {
    let ev = 0;
    for (const second of VALUES) {
      const [sum] = add(v, v === 11, second);
      // After a split two cards with 21 push against a dealer blackjack and are compared as 21 otherwise.
      let hand = v === 11 && splitAcesOneCard ? stand(sum, up) : doubleAfterSplit ? twoCards(v, second, up) : best(sum, v === 11 || second === 11, up);
      if (!peeks(up) && sum === 21) hand += (dealers[up][99] ?? 0) * 1;
      ev += chance(second) * hand;
    }
    return ev;
  };
  let totalEv = 0;
  for (const up of VALUES) {
    const dealerBlackjack = up === 11 ? chance(10) : up === 10 ? chance(11) : 0;
    for (const a of VALUES) {
      for (const b of VALUES) {
        const weight = chance(up) * chance(a) * chance(b);
        const blackjack = (a === 11 && b === 10) || (a === 10 && b === 11);
        if (blackjack) {
          totalEv += weight * (1 - dealerBlackjack) * 1.5;
          continue;
        }
        let ev = twoCards(a, b, up);
        if (a === b) ev = Math.max(ev, 2 * afterSplit(a, up));
        totalEv += peeks(up) ? weight * ((1 - dealerBlackjack) * ev - dealerBlackjack) : weight * ev;
      }
    }
  }
  return { peek, splitAcesOneCard, doubleAfterSplit, rtp: 1 + totalEv };
}
