// Stake Rock Paper Scissors.
// Specification: stake/docs/provably-fair-2026-11-20.md, "Rock Paper Scissors".
// Reference cases: stake/audits/rock-paper-scissors/02-rng/reference-cases.json.
import { floats, inputsPerIndex } from "./core.mjs";

export const HANDS = ["rock", "paper", "scissors"];
// The multiplier before the first win. Every win doubles it, a draw leaves it as it is.
export const RETURN = 0.98;

// One float per round: the house plays floor(float × 3), 0 rock, 1 paper, 2 scissors. A game can go on for any
// number of rounds, so the caller says how many rounds to compute.
export function result(serverSeed, clientSeed, nonce, rounds) {
  const draws = floats(serverSeed, clientSeed, nonce, rounds);
  return { floats: draws, house: draws.map((float) => HANDS[Math.floor(float * 3)]) };
}

// Rock beats scissors, paper beats rock, scissors beats paper.
export const outcome = (player, house) => (player === house ? "draw" : HANDS[(HANDS.indexOf(house) + 1) % 3] === player ? "win" : "lose");

// Plays the picks against the house, round by round, until a round is lost or the picks run out.
export function play(house, picks) {
  const rounds = [];
  let wins = 0;
  for (let i = 0; i < picks.length; i++) {
    const round = outcome(picks[i], house[i]);
    rounds.push(round);
    if (round === "win") wins += 1;
    if (round === "lose") return { rounds, wins, lost: true };
  }
  return { rounds, wins, lost: false };
}

// The multiplier after `wins` wins: 0.98 × 2^wins.
export const multiplier = (wins) => RETURN * 2 ** wins;

// Exact chance of winning `wins` rounds before losing one, and the RTP of cashing out then. A round that is drawn is
// played again, so only the share of wins among the rounds that decide matters. 2^32 is not a multiple of 3: one
// hand of the house is produced by one float more than the other two, so the chance depends very slightly on the
// player's picks. The lowest and the highest value are exact bounds.
export function enumerate(wins) {
  const inputs = inputsPerIndex(3).map(Number);
  const shares = HANDS.map((_, pick) => {
    const beats = inputs[(pick + 2) % 3];
    const losesTo = inputs[(pick + 1) % 3];
    return beats / (beats + losesTo);
  });
  const pays = multiplier(wins);
  const minChance = Math.min(...shares) ** wins;
  const maxChance = Math.max(...shares) ** wins;
  return { wins, multiplier: pays, statedChance: 1 / 2 ** wins, minChance, maxChance, minRtp: minChance * pays, maxRtp: maxChance * pays };
}

export { inputsPerIndex };
