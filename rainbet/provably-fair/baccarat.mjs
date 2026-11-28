// Rainbet Baccarat.
// Specification: rainbet/docs/provably-fair-2026-11-27.md, section "Baccarat", "Current Logic".
import { gameStream, unbiasedInt } from "./core.mjs";

export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K"];
export const SUITS = ["c", "d", "h", "s"];
export const DECKS = 8;

// Shoe order: 8 times (suit-major: all ranks of c, then d, h, s). The stream is HMAC-SHA256.
export const shoe = () => Array.from({ length: DECKS }, () => SUITS.flatMap((s) => RANKS.map((r) => r + s))).flat();

export const cardValue = (card) => (card[0] === "A" ? 1 : "TJQK".includes(card[0]) ? 0 : Number(card[0]));
export const handTotal = (cards) => cards.reduce((t, c) => t + cardValue(c), 0) % 10;

// Third-card rule of the banker. playerThird is the value of the player's third card, or null if the player stood.
export function bankerDraws(bankerTotal, playerThird) {
  if (playerThird === null) return bankerTotal <= 5;
  switch (bankerTotal) {
    case 0: case 1: case 2: return true;
    case 3: return playerThird !== 8;
    case 4: return playerThird >= 2 && playerThird <= 7;
    case 5: return playerThird >= 4 && playerThird <= 7;
    case 6: return playerThird === 6 || playerThird === 7;
    default: return false;
  }
}

// Lazy partial Fisher-Yates: draw k takes an unbiased index j in [0, n-k), swaps it with position n-k-1 and returns that position.
// Deal order: player, banker, player, banker; then player third (if player total <= 5), then banker third. No third cards on a natural (8 or 9).
export function result(serverSeed, clientSeed, nonce) {
  const records = shoe();
  const stream = gameStream(serverSeed, clientSeed, nonce, "baccarat", "sha256");
  const draw = () => {
    const remaining = records.length - drawn++;
    const j = unbiasedInt(stream, remaining);
    const t = remaining - 1;
    [records[t], records[j]] = [records[j], records[t]];
    return records[t];
  };
  let drawn = 0;
  const [p1, b1, p2, b2] = [draw(), draw(), draw(), draw()];
  const playerCards = [p1, p2];
  const bankerCards = [b1, b2];
  const isNatural = handTotal(playerCards) >= 8 || handTotal(bankerCards) >= 8;
  if (!isNatural) {
    let playerThird = null;
    if (handTotal(playerCards) <= 5) {
      const c = draw();
      playerCards.push(c);
      playerThird = cardValue(c);
    }
    if (bankerDraws(handTotal(bankerCards.slice(0, 2)), playerThird)) bankerCards.push(draw());
  }
  const playerTotal = handTotal(playerCards);
  const bankerTotal = handTotal(bankerCards);
  const winner = playerTotal > bankerTotal ? "player" : bankerTotal > playerTotal ? "banker" : "tie";
  return { winner, isNatural, playerCards, playerTotal, bankerCards, bankerTotal };
}
