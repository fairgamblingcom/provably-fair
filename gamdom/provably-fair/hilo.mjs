// Gamdom Hilo.
// Specification: gamdom/docs/provably-fair-2026-11-24.md, "How it works" and "Sample Code", section "Hilo".
// Reference cases: gamdom/audits/hilo/02-rng/reference-cases.json.
import { createHash } from "node:crypto";

export const SALT = "00000000000000000000edc5e1ed1ff95db154803c98356e3856e8eb8c74fd2d";
export const previousHash = (hash) => createHash("sha256").update(hash, "utf8").digest("hex");

// formDeck: 33 times every card 2 to 9, J, Q, K, A in red and black, then 8 jokers: 800 cards. There is no 10.
export const VALUES = [2, 3, 4, 5, 6, 7, 8, 9, "J", "Q", "K", "A"];
export const DECK = [];
for (let i = 0; i < 33; i++) for (const number of VALUES) for (const color of ["red", "black"]) DECK.push({ color, number });
for (let i = 0; i < 8; i++) DECK.push({ color: "joker", number: "Joker" });

// The card of a round: SHA-256 of the JSON text ["<round hash>","<salt>"], its first 13 hex characters modulo 800.
export function result(hash) {
  const seed = createHash("sha256").update(JSON.stringify([hash, SALT]), "utf8").digest("hex");
  const index = Number(BigInt("0x" + seed.slice(0, 13)) % BigInt(DECK.length));
  return { seed, index, card: DECK[index] };
}
// The server names J, Q, K and A as 10, 11, 12 and 13: the twelve values are numbered 2 to 13, and there is no 10 card.
export const serverNumber = (card) => ({ J: 10, Q: 11, K: 12, A: 13 })[card.number] ?? card.number;

// The fixed bets the game shows, with their winning cards among the 800.
export const BETS = {
  red: { multiplier: 2, wins: (c) => c.color === "red" },
  black: { multiplier: 2, wins: (c) => c.color === "black" },
  joker: { multiplier: 99, wins: (c) => c.color === "joker" },
  "2-9": { multiplier: 1.5, wins: (c) => typeof c.number === "number" },
  JQKA: { multiplier: 3, wins: (c) => ["J", "Q", "K", "A"].includes(c.number) },
  KA: { multiplier: 6, wins: (c) => ["K", "A"].includes(c.number) },
  A: { multiplier: 12, wins: (c) => c.number === "A" },
};
export function enumerate() {
  const total = 2n ** 52n;
  const base = total / 800n;
  const extra = total % 800n;
  const weight = (i) => Number(base + (BigInt(i) < extra ? 1n : 0n)) / Number(total);
  return Object.fromEntries(Object.entries(BETS).map(([k, b]) => {
    let p = 0;
    DECK.forEach((c, i) => { if (b.wins(c)) p += weight(i); });
    return [k, { multiplier: b.multiplier, chance: p, rtp: p * b.multiplier }];
  }));
}

// Hi and Lo bet that the card is higher or lower than the card of the round before, by the order 2 to 9, J, Q, K, A.
// An equal card and a joker lose both. The multiplier is 0.99 divided by the chance, which the game shows with two
// decimals: after a K, Hi wins on the 66 aces of the 800 cards and pays 12.00×, Lo on the 660 cards 2 to Q and pays 1.20×.
export const rankOf = (card) => (card.color === "joker" ? null : VALUES.indexOf(card.number));
export function hiLo(previous) {
  const r = rankOf(previous);
  const count = (f) => DECK.filter((c) => c.color !== "joker" && f(rankOf(c))).length;
  const hi = r === null ? 0 : count((x) => x > r);
  const lo = r === null ? 0 : count((x) => x < r);
  const m = (n) => (n === 0 ? null : 0.99 / (n / DECK.length));
  return { hi: { cards: hi, multiplier: m(hi) }, lo: { cards: lo, multiplier: m(lo) } };
}
