// Gamdom Blackjack.
// Specification: gamdom/docs/provably-fair-2026-11-24.md, "Sample Code", section "Blackjack".
// Reference cases: gamdom/audits/blackjack/02-rng/reference-cases.json.
import { digestHex } from "./core.mjs";

// createBlackjack: 32 cards from the 128 hex characters, 4 per card: index = floor(value / 65536 × 52). Every card is
// drawn on its own, so the same card can come up twice in a round: an unlimited deck.
const SUITS = ["hearts", "diamonds", "clubs", "spades"];
const SHORTS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
export const MAX_CARDS = 32;
export function toCard(index) {
  const rank = index % 13;
  const short = SHORTS[rank];
  return { index, suit: SUITS[Math.floor(index / 13)], short, value: short === "A" ? 11 : Math.min(10, rank + 2) };
}
export function cards(serverSeed, clientSeed, nonce) {
  const hex = digestHex(serverSeed, clientSeed, nonce);
  return Array.from({ length: MAX_CARDS }, (_, i) => toCard(Math.floor((parseInt(hex.slice(4 * i, 4 * i + 4), 16) / 65536) * 52)));
}

// How many of the 65,536 values of 4 hex characters give each of the 52 cards, and each value 2 to 11.
export function cardCounts() {
  const counts = new Array(52).fill(0);
  for (let v = 0; v < 65536; v++) counts[Math.floor((v / 65536) * 52)] += 1;
  return counts;
}
export function valueChances() {
  const out = {};
  cardCounts().forEach((n, i) => {
    const v = toCard(i).value;
    out[v] = (out[v] ?? 0) + n / 65536;
  });
  return out;
}

// The RTP of the main bet when every decision is the one with the highest expected value, for an unlimited deck with
// the chances of the 16-bit cards. Rules stated by the game: the dealer draws to 17 and stands on soft 17, a blackjack
// pays 3 to 2, double on two cards, split a pair, 21 after a split is no blackjack, insurance pays 2 to 1 and is not
// taken. Open rules are parameters:
//   peek              whether the round ends at once when the dealer has a blackjack (true), only with an ace open
//                     ("ace"), or only after the player has played, with doubles and splits lost to it (false)
//   splitAcesOneCard  whether split aces get one card each and stand
//   doubleAfterSplit  whether a hand after a split may double
export function enumerate({ peek = true, splitAcesOneCard = false, doubleAfterSplit = true, chances = valueChances() } = {}) {
  const peeks = (up) => peek === true || (peek === "ace" && up === 11);
  const VALUES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const chance = (v) => chances[v];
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
  const twoCards = (a, b, up) => {
    const [sum, soft] = add(a, a === 11, b);
    return Math.max(best(sum, soft, up), double(sum, soft, up));
  };
  const afterSplit = (v, up) => {
    let ev = 0;
    for (const second of VALUES) {
      const [sum] = add(v, v === 11, second);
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

// The deal, as the hands of the session show it: card 1 to the player, card 2 the dealer's open card, card 3 to the
// player, card 4 the dealer's hidden card. Then the cards go out in the order of play: after a split each of the two
// hands gets its second card at once, then every hit and double takes the next card, and the dealer draws last, to 17,
// standing on a soft 17. Split aces get one card each and stand.
export function totalOf(list) {
  let s = list.reduce((a, c) => a + c.value, 0);
  let aces = list.filter((c) => c.short === "A").length;
  while (s > 21 && aces > 0) {
    s -= 10;
    aces -= 1;
  }
  return { total: s, soft: aces > 0 };
}
export function replay(deck, moves) {
  let next = 4;
  const draw = () => deck[next++];
  let hands = [{ cards: [deck[0], deck[2]], doubled: false, done: false }];
  const dealer = [deck[1], deck[3]];
  let active = 0;
  for (const m of moves) {
    const h = hands[active];
    if (m === "insurance-no") continue;
    if (m === "split") {
      const [a, b] = h.cards;
      hands = [{ cards: [a, draw()], doubled: false, done: false }, { cards: [b, draw()], doubled: false, done: false }];
      if (a.short === "A") hands.forEach((x) => (x.done = true));
    } else if (m === "hit") {
      h.cards.push(draw());
      if (totalOf(h.cards).total >= 21) h.done = true;
    } else if (m === "double") {
      h.cards.push(draw());
      h.doubled = true;
      h.done = true;
    } else if (m === "stand") h.done = true;
    while (active < hands.length && hands[active].done) active += 1;
  }
  // The dealer plays out the hand also when every hand of the player is bust (hands 7, 11 and 13 of the session).
  while (totalOf(dealer).total < 17) dealer.push(draw());
  return { hands, dealer };
}

// Coins won by the main bets of one seat, at `coins` per hand: a win pays 2 times the stake, a push 1, a blackjack on
// the first two cards (not after a split) 2.5, cut to whole coins.
export function settle({ hands, dealer }, coins) {
  const d = totalOf(dealer).total;
  const dealerBj = dealer.length === 2 && d === 21;
  let won = 0;
  for (const h of hands) {
    const stake = coins * (h.doubled ? 2 : 1);
    const t = totalOf(h.cards).total;
    const bj = hands.length === 1 && h.cards.length === 2 && t === 21;
    if (t > 21) continue;
    if (bj && !dealerBj) won += Math.floor(stake * 2.5);
    else if (dealerBj && !bj) continue;
    else if (d > 21 || t > d) won += stake * 2;
    else if (t === d) won += stake;
  }
  return won;
}
