// Stake Video Poker.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Video Poker" and "Shuffle of Game Events".
// Reference cases: stake/audits/video-poker/02-rng/reference-cases.json.
import { CARDS, byteStream, bytesToFloat, inputsPerIndex } from "./core.mjs";

// The pay table of the game, multipliers of the bet with the stake included. A pair of jacks or better returns the
// bet. Read from the game: stake/audits/video-poker/03-game-logic/01-default.png.
export const PAYS = { royalFlush: 800, straightFlush: 60, fourOfAKind: 22, fullHouse: 9, flush: 6, straight: 4, threeOfAKind: 3, twoPair: 2, jacksOrBetter: 1, nothing: 0 };
export const LINES = Object.keys(PAYS);
export const DECK = 52;
// A bet can use at most ten cards: five dealt and up to five drawn.
export const CARDS_IN_PLAY = 10;

// One float per card: pick = floor(float × cards left). The first float picks one of 52, the second one of 51 and so
// on. 52 floats are 208 bytes, so the stream of a whole deck runs over rounds 0 to 6.
export function picks(serverSeed, clientSeed, nonce, count = DECK) {
  const stream = byteStream(serverSeed, clientSeed, nonce);
  return Array.from({ length: count }, (_, i) => Math.floor(bytesToFloat([stream.next().value, stream.next().value, stream.next().value, stream.next().value]) * (DECK - i)));
}

// The deck of one bet in the order it is dealt: every pick takes its card out of the cards that are left.
export const shuffle = (picked) => {
  const pool = [...Array(DECK).keys()];
  return picked.map((pick) => pool.splice(pick, 1)[0]);
};
export const deck = (serverSeed, clientSeed, nonce, count = DECK) => shuffle(picks(serverSeed, clientSeed, nonce, count));

// Stake's card order: index / 4 is the rank from 2 (0) to ace (12), index % 4 the suit ♦ ♥ ♠ ♣.
const rankOf = (index) => index >> 2;
const suitOf = (index) => index & 3;

// The line of the pay table a hand of five cards makes.
export function handOf(cards) {
  const ranks = cards.map(rankOf).sort((a, b) => a - b);
  const counts = new Map();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);
  const groups = [...counts.values()].sort((a, b) => b - a);
  const flush = cards.every((c) => suitOf(c) === suitOf(cards[0]));
  // Five ranks in a row. The ace also counts as the low card of ace to five.
  const straight = groups.length === 5 && (ranks[4] - ranks[0] === 4 || ranks.join() === "0,1,2,3,12");
  if (flush && straight) return ranks[0] === 8 ? "royalFlush" : "straightFlush";
  if (groups[0] === 4) return "fourOfAKind";
  if (groups[0] === 3 && groups[1] === 2) return "fullHouse";
  if (flush) return "flush";
  if (straight) return "straight";
  if (groups[0] === 3) return "threeOfAKind";
  if (groups[0] === 2 && groups[1] === 2) return "twoPair";
  if (groups[0] === 2 && [...counts].some(([r, n]) => n === 2 && r >= 9)) return "jacksOrBetter";
  return "nothing";
}

// The first five cards of the deck are dealt. The player holds any of them (positions 1 to 5). The cards that are
// not held are replaced from left to right by the next cards of the deck: the sixth, the seventh and so on.
export function play(shuffled, holds) {
  const dealt = shuffled.slice(0, 5);
  let next = 5;
  const final = dealt.map((card, i) => (holds.includes(i + 1) ? card : shuffled[next++]));
  const hand = handOf(final);
  return { dealt: dealt.map((i) => CARDS[i]), final: final.map((i) => CARDS[i]), hand, multiplier: PAYS[hand] };
}

export function result(serverSeed, clientSeed, nonce, { holds = [] } = {}) {
  const picked = picks(serverSeed, clientSeed, nonce, CARDS_IN_PLAY);
  const shuffled = shuffle(picked);
  return { picks: picked, deck: shuffled, cards: shuffled.map((i) => CARDS[i]), ...play(shuffled, holds) };
}

// Everything below treats the shuffle as perfectly even. The floats are not perfectly even, because 2^32 is not a
// multiple of every number of cards left, but the difference is below one part in eighty million per card.

const CHOOSE = Array.from({ length: DECK + 1 }, () => new Float64Array(6));
for (let n = 0; n <= DECK; n++) {
  CHOOSE[n][0] = 1;
  for (let k = 1; k <= 5; k++) CHOOSE[n][k] = n === 0 ? 0 : CHOOSE[n - 1][k - 1] + CHOOSE[n - 1][k];
}
const SIZE = Uint8Array.from({ length: 32 }, (_, mask) => [0, 1, 2, 3, 4].filter((i) => mask & (1 << i)).length);
// The place of a set of cards among all sets of its size. `hand` is sorted, `mask` says which of its cards are in the set.
const placeOf = (hand, mask) => {
  let place = 0;
  let k = 0;
  for (let i = 0; i < 5; i++) if (mask & (1 << i)) place += CHOOSE[hand[i]][++k];
  return place;
};
const eachHand = (visit) => {
  const hand = new Array(5);
  for (hand[0] = 0; hand[0] < 48; hand[0]++)
    for (hand[1] = hand[0] + 1; hand[1] < 49; hand[1]++)
      for (hand[2] = hand[1] + 1; hand[2] < 50; hand[2]++)
        for (hand[3] = hand[2] + 1; hand[3] < 51; hand[3]++) for (hand[4] = hand[3] + 1; hand[4] < 52; hand[4]++) visit(hand);
};

// For every set of up to five cards: how many five-card hands that contain the set make each line of the pay table,
// and what these hands pay in total. Built once from all 2,598,960 hands.
let tables;
function build() {
  if (tables) return tables;
  const paid = [0, 1, 2, 3, 4, 5].map((k) => new Float64Array(CHOOSE[DECK][k]));
  const made = LINES.map(() => [0, 1, 2, 3, 4, 5].map((k) => new Uint32Array(CHOOSE[DECK][k])));
  eachHand((hand) => {
    const line = LINES.indexOf(handOf(hand));
    const pays = PAYS[LINES[line]];
    for (let mask = 0; mask < 32; mask++) {
      const place = placeOf(hand, mask);
      made[line][SIZE[mask]][place] += 1;
      paid[SIZE[mask]][place] += pays;
    }
  });
  tables = { paid, made };
  return tables;
}

// What all final hands pay in total when the cards in `held` (a mask over the sorted hand) are kept and the others
// are drawn again from the 47 cards that were not dealt: the total of all hands that contain the held cards, minus
// the hands that also contain a discarded card (inclusion and exclusion over the discarded cards).
const totalOver = (table, hand, held) => {
  const discards = 31 ^ held;
  let total = 0;
  for (let t = discards; ; t = (t - 1) & discards) {
    const value = table[SIZE[held | t]][placeOf(hand, held | t)];
    total += SIZE[t] & 1 ? -value : value;
    if (t === 0) break;
  }
  return total;
};
const drawsOf = (held) => CHOOSE[47][5 - SIZE[held]];

// The cards to hold with the highest expected payout, for five dealt cards in the order they lie on the table.
// Returns the positions to hold (1 to 5) and the expected multiplier. Of several holds with the same expectation it
// returns the one that keeps the fewest cards.
export function bestHold(dealt) {
  const { paid } = build();
  const order = [0, 1, 2, 3, 4].sort((a, b) => dealt[a] - dealt[b]);
  const hand = order.map((i) => dealt[i]);
  let best = { held: 0, expected: -1 };
  for (let held = 0; held < 32; held++) {
    const expected = totalOver(paid, hand, held) / drawsOf(held);
    if (expected > best.expected + 1e-12) best = { held, expected };
  }
  const holds = [0, 1, 2, 3, 4].filter((i) => best.held & (1 << i)).map((i) => order[i] + 1).sort((a, b) => a - b);
  return { holds, expected: best.expected, mask: best.held, hand };
}

// The return of the game when the player always holds the cards with the highest expected payout, and the chance of
// every line of the pay table with that play. All 2,598,960 first hands are taken, each with its 32 ways to hold,
// and every possible draw is counted.
export function enumerate() {
  const { paid, made } = build();
  const firstHands = CHOOSE[DECK][5];
  const dealtLines = Object.fromEntries(LINES.map((line, i) => [line, made[i][0][0]]));
  let best = 0;
  let keepAll = 0;
  let drawAll = 0;
  const chance = LINES.map(() => 0);
  const holdSizes = [0, 0, 0, 0, 0, 0];
  eachHand((hand) => {
    const { mask, expected } = bestHold(hand);
    best += expected;
    holdSizes[SIZE[mask]] += 1;
    keepAll += paid[5][placeOf(hand, 31)];
    drawAll += totalOver(paid, hand, 0) / drawsOf(0);
    LINES.forEach((_, line) => (chance[line] += totalOver(made[line], hand, mask) / drawsOf(mask)));
  });
  return {
    firstHands,
    dealtLines,
    rtp: best / firstHands,
    rtpKeepingAllFive: keepAll / firstHands,
    rtpDrawingAllFive: drawAll / firstHands,
    chanceByLine: Object.fromEntries(LINES.map((line, i) => [line, chance[i] / firstHands])),
    bestHoldSizes: holdSizes,
  };
}

export { inputsPerIndex };
