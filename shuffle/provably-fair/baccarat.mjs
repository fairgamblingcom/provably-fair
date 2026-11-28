// Shuffle Baccarat.
// Specification: shuffle/docs/provably-fair-2026-11-22.md, "Game Events", section "Baccarat".
// Reference cases: shuffle/audits/baccarat/02-rng/reference-cases.json.
import { floats } from "./core.mjs";

// The cards: four suits of 2, then of 3, up to four aces. The suits run diamonds, hearts, spades, clubs, as in Hilo:
// Shuffle's verifier shows the cards 0 and 1 of a rank in red and the cards 2 and 3 in black. The card list in the
// Baccarat section of the documentation names another order (spades, hearts, diamonds, clubs). The suit never changes
// a payout: a perfect pair is the same card twice.
const SUITS = ["♦", "♥", "♠", "♣"];
export const isRed = (index) => index % 4 < 2;
const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
export const CARDS = RANKS.flatMap((rank) => SUITS.map((suit) => suit + rank));
export const rankOf = (index) => RANKS[index >> 2];
// The points of a card: ace 1, two to nine their number, ten and the pictures 0.
export const pointsOf = (index) => (index >> 2 === 12 ? 1 : index >> 2 <= 7 ? (index >> 2) + 2 : 0);
const total = (cards) => cards.reduce((sum, card) => sum + pointsOf(card), 0) % 10;

// The third-card rules of baccarat. `player` and `banker` are the first two cards of each hand, `next` hands out
// the following cards.
function deal(first, next) {
  const player = [first[0], first[2]];
  const banker = [first[1], first[3]];
  const natural = total(player) >= 8 || total(banker) >= 8;
  if (!natural) {
    let third = null;
    if (total(player) <= 5) {
      third = next();
      player.push(third);
    }
    const b = total(banker);
    const t = third === null ? null : pointsOf(third);
    const draws = third === null ? b <= 5 : b <= 2 || (b === 3 && t !== 8) || (b === 4 && t >= 2 && t <= 7) || (b === 5 && t >= 4 && t <= 7) || (b === 6 && (t === 6 || t === 7));
    if (draws) banker.push(next());
  }
  return { player, banker, natural };
}

// One float per card, from an unlimited deck: card = floor(float × 52). The cards go to the player, the banker, the
// player, the banker, then the player's third card if it is drawn, then the banker's.
export function result(serverSeed, clientSeed, nonce) {
  const draws = floats(serverSeed, clientSeed, nonce, 6).map((f) => Math.floor(f * 52));
  let used = 4;
  const hands = deal(draws, () => draws[used++]);
  return { cards: draws.slice(0, used), ...outcomeOf(hands) };
}

export function outcomeOf({ player, banker, natural }) {
  const p = total(player);
  const b = total(banker);
  return { playerCards: player, bankerCards: banker, playerPoints: p, bankerPoints: b, natural, outcome: p > b ? "PLAYER_WIN" : b > p ? "BANKER_WIN" : "TIE" };
}

const pair = (cards) => cards[0] >> 2 === cards[1] >> 2;
const suited = (cards) => cards[0] === cards[1];
// What the bonus bet on a side pays to 1: 1 for a win with a natural, and for a win without one by the margin in
// points. A tie of two naturals returns the stake. Margins 4, 5, 7, 8 and 9 follow the usual table of this side bet
// and are not observed, see shuffle/audits/baccarat/README.md.
const BONUS_BY_MARGIN = { 4: 1, 5: 2, 6: 4, 7: 6, 8: 10, 9: 30 };
function bonus(round, side) {
  const mine = side === "PLAYER" ? round.playerPoints : round.bankerPoints;
  const theirs = side === "PLAYER" ? round.bankerPoints : round.playerPoints;
  const cards = side === "PLAYER" ? round.playerCards : round.bankerCards;
  const myNatural = cards.length === 2 && mine >= 8;
  if (round.natural && mine === theirs) return 1;
  if (mine <= theirs) return 0;
  if (myNatural) return 2;
  const to1 = BONUS_BY_MARGIN[mine - theirs];
  return to1 ? to1 + 1 : 0;
}

// What one bet returns per unit staked, stake included.
export function returns(round, type) {
  const tie = round.outcome === "TIE";
  switch (type) {
    case "PLAYER":
      return tie ? 1 : round.outcome === "PLAYER_WIN" ? 2 : 0;
    case "BANKER":
      return tie ? 1 : round.outcome === "BANKER_WIN" ? 1.95 : 0;
    case "TIE":
      return tie ? 9 : 0;
    case "PLAYER_PAIR":
      return pair(round.playerCards) ? 12 : 0;
    case "BANKER_PAIR":
      return pair(round.bankerCards) ? 12 : 0;
    case "EITHER_PAIR":
      return pair(round.playerCards) || pair(round.bankerCards) ? 6 : 0;
    case "PERFECT_PAIR":
      return suited(round.playerCards) || suited(round.bankerCards) ? 26 : 0;
    case "PLAYER_BONUS":
      return bonus(round, "PLAYER");
    case "BANKER_BONUS":
      return bonus(round, "BANKER");
    default:
      throw new Error(`unknown bet ${type}`);
  }
}
export const BETS = ["PLAYER", "BANKER", "TIE", "PLAYER_PAIR", "BANKER_PAIR", "EITHER_PAIR", "PERFECT_PAIR", "PLAYER_BONUS", "BANKER_BONUS"];

// Exact RTP of every bet for an unlimited deck with even draws: all 52^4 first deals by their ranks and suits are
// too many to list one by one, so the hands are enumerated by card with weights. A card is one of 52 with the same
// chance. Pairs need the cards themselves, the points only the ranks.
export function enumerate() {
  const sums = Object.fromEntries(BETS.map((b) => [b, 0]));
  const outcomes = { PLAYER_WIN: 0, BANKER_WIN: 0, TIE: 0 };
  // The first four cards as (rank, suited-with-partner) classes: for each hand the two ranks and whether the two
  // cards are the same card. Two cards of one rank are the same card with a chance of 1/4.
  for (let p1 = 0; p1 < 13; p1++) for (let p2 = 0; p2 < 13; p2++) for (let b1 = 0; b1 < 13; b1++) for (let b2 = 0; b2 < 13; b2++) {
    const variants = [];
    for (const ps of p1 === p2 ? [true, false] : [false]) for (const bs of b1 === b2 ? [true, false] : [false]) variants.push({ ps, bs, weight: (p1 === p2 ? (ps ? 0.25 : 0.75) : 1) * (b1 === b2 ? (bs ? 0.25 : 0.75) : 1) });
    for (const v of variants) {
      const first = [p1 * 4, b1 * 4, p2 * 4 + (p1 === p2 && !v.ps ? 1 : 0), b2 * 4 + (b1 === b2 && !v.bs ? 1 : 0)];
      // The third cards: at most two more, by rank.
      const walk = (extra, weight) => {
        let used = 0;
        let missing = false;
        const hands = deal(first, () => {
          if (used < extra.length) return extra[used++] * 4;
          missing = true;
          return 0;
        });
        if (missing) {
          for (let r = 0; r < 13; r++) walk([...extra, r], weight / 13);
          return;
        }
        const round = outcomeOf(hands);
        outcomes[round.outcome] += weight;
        for (const b of BETS) sums[b] += weight * returns(round, b);
      };
      walk([], v.weight / 13 ** 4);
    }
  }
  return { outcomes, rtp: sums };
}
