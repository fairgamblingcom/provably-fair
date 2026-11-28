// Stake Tome of Life.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Scarab Spin / Tome of Life".
// Reference cases: stake/audits/tome-of-life/02-rng/reference-cases.json.
//
// Tome of Life runs on the machine of Scarab Spin with other pictures: Stake's calculation page lists the same
// symbols on the same five reels for both games (stake/audits/tome-of-life/02-rng/02b-reel-strips-1.png to
// 02b-reel-strips-3.png), and the game shows the same rules, the same pay table and the same 20 lines under Game
// Info (stake/audits/tome-of-life/03-game-logic/01d-game-info-rules.png to 01g-game-info-paylines.png). Everything
// is therefore taken from scarab-spin.mjs. The one addition is that the bonus can be bought.
import { enumerate as enumerateMachine } from "./scarab-spin.mjs";

export * from "./scarab-spin.mjs";

// What the game calls the symbols.
export const NAMES = { nine: "Green Rune", ten: "Red Rune", jack: "Yellow Rune", queen: "Aqua Rune", king: "Blue Rune", ace: "Purple Rune", five: "Eye Pendant", four: "Hand", three: "Blue Pendant", two: "Red Bat", one: "Green Skull", wild: "Tome", scatter: "Healer" };

// The price of a bought bonus in bets. A bought bonus has no paid spin: round 0 is the first of 15 free spins, and
// result(serverSeed, clientSeed, nonce, { lines, bought: true }) plays it. Its payout is the bet times the total of
// its rounds, so the multiplier on the price is that total divided by 37.
export const BONUS_BUY_PRICE = 37;

// The exact RTP of the game and of a bought bonus: what a bonus pays on average, divided by its price.
export function enumerate(options) {
  const exact = enumerateMachine(options);
  return { ...exact, rtpBoughtBonus: exact.expectedPayoutOfABonusInBets / BONUS_BUY_PRICE };
}
