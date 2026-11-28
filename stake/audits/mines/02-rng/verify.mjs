// Stake Mines, step 1 of 3: every bet on file reproduces from its seeds. Run: node stake/audits/mines/02-rng/verify.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256Hex } from "../../../provably-fair/core.mjs";
import { TILES, multiplier, result, wins } from "../../../provably-fair/mines.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const read = (file) => JSON.parse(readFileSync(here + file, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Every reference case must reproduce: the seed commitment, the mines in the order Stake shows them (or, where
// only the board is on a screenshot, the tiles that carry a mine), win or loss, and the payout. A payout on screen is the bet amount times the multiplier, shown with 8 decimals.
const cases = read("reference-cases.json");
let failures = 0;
for (const c of cases) {
  const { mines } = result(c.serverSeed, c.clientSeed, c.nonce, c.settings);
  const checks = [];
  if (c.expected.mines) checks.push(["mines", mines, c.expected.mines]);
  if (c.expected.minesOnBoard) checks.push(["mines on board", [...mines].sort((a, b) => a - b), c.expected.minesOnBoard]);
  if (c.serverSeedHash) checks.push(["hash", sha256Hex(c.serverSeed), c.serverSeedHash]);
  if (c.bet) {
    const won = wins(mines, c.bet.opened);
    checks.push(["win", won, c.expected.win]);
    if (c.expected.payout !== undefined) {
      const paid = won ? Number((c.bet.amount * multiplier({ mines: c.settings.mines, tiles: c.bet.opened.length })).toFixed(8)) : 0;
      checks.push(["payout", paid, c.expected.payout]);
    }
  }
  for (const [what, got, want] of checks) {
    if (!same(got, want)) {
      failures += 1;
      console.log(`FAIL  ${c.id} ${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  }
}
console.log(`reference cases   ${cases.length} cases, ${failures} failures`);

// Live bets: every bet is recomputed from the revealed seed of its block. Checked are the seed commitments, the
// chain of hashes from block to block, the nonces, the mines in Stake's order, win or loss, the payout, and the
// account balance from bet to bet. Stake sends amounts as floating-point numbers, so a balance step is compared
// with a tolerance of 0.000000001.
let liveFailures = 0;
// All settings: 1 to 24 mines, each with 1 opened tile up to every tile without a mine (300 in all).
let settingsTotal = 0;
for (let mines = 1; mines < TILES; mines++) settingsTotal += TILES - mines;
if (existsSync(`${here}../06-production/live-bets.csv`)) {
  const fail = (text) => {
    liveFailures += 1;
    if (liveFailures <= 10) console.log(`FAIL  live ${text}`);
  };
  const { blocks } = read("../06-production/live-blocks.json");
  blocks.forEach((b, i) => {
    if (sha256Hex(b.serverSeed) !== b.serverSeedHash) fail(`block ${b.block}: the revealed seed does not hash to the hash shown before play`);
    if (b.activeHashAfterRotation !== b.nextServerSeedHash) fail(`block ${b.block}: the next hash did not become active`);
    if (i > 0 && blocks[i - 1].nextServerSeedHash !== b.serverSeedHash) fail(`block ${b.block}: its hash was not announced in the block before`);
  });
  const byBlock = new Map(blocks.map((b) => [b.block, b]));
  const lines = readFileSync(`${here}../06-production/live-bets.csv`, "utf8").trim().split("\n").slice(1);
  const expectedNonce = new Map();
  const shown = new Set();
  const paid = new Map();
  let won = 0;
  let roundedInReply = 0;
  let payoutsBelowEightDecimals = 0;
  let balance = null;
  for (const line of lines) {
    const [block, nonce, mines, opened, reportedMines, amount, cashoutMultiplier, payout, balanceBefore, balanceAfter] = line.split(",");
    const b = byBlock.get(Number(block));
    const id = `block ${block} nonce ${nonce}`;
    const next = (expectedNonce.get(block) ?? b.firstNonce - 1) + 1;
    expectedNonce.set(block, next);
    if (Number(nonce) !== next) fail(`${id}: nonce out of sequence`);
    const settings = { mines: Number(mines) };
    const picks = opened.split(" ").map(Number);
    const computed = result(b.serverSeed, b.clientSeed, Number(nonce), settings).mines;
    if (!same(computed, reportedMines.split(" ").map(Number))) fail(`${id}: mines differ`);
    if (!wins(computed, picks.slice(0, -1))) fail(`${id}: the round went on after a mine`);
    const safe = wins(computed, picks);
    for (let k = 1; k <= picks.length - (safe ? 0 : 1); k++) shown.add(`${mines}/${k}`);
    const pays = safe ? Number(amount) * multiplier({ mines: settings.mines, tiles: picks.length }) : 0;
    if (pays !== Number(payout)) fail(`${id}: paid ${payout}, expected ${pays}`);
    if (balance !== null && balanceBefore !== balance) fail(`${id}: the balance before the bet is not the balance after the bet before`);
    if (Math.abs(Number(balanceAfter) - Number(balanceBefore) - (Number(payout) - Number(amount))) > 1e-9) fail(`${id}: the balance did not move by payout minus bet`);
    balance = balanceAfter;
    if (safe) {
      const exactMultiplier = multiplier({ mines: settings.mines, tiles: picks.length });
      won += 1;
      paid.set(`${mines}/${picks.length}`, exactMultiplier);
      if (Math.fround(Number(cashoutMultiplier)) !== Math.fround(exactMultiplier)) fail(`${id}: the multiplier in the cash-out reply is ${cashoutMultiplier}`);
      if (Number(cashoutMultiplier) !== exactMultiplier) roundedInReply += 1;
      if (Math.abs(Number(payout) * 1e8 - Math.round(Number(payout) * 1e8)) > 1e-4) payoutsBelowEightDecimals += 1;
    }
  }
  blocks.forEach((b) => {
    if (expectedNonce.get(String(b.block)) !== b.lastNonce) fail(`block ${b.block}: last nonce is not ${b.lastNonce}`);
  });
  const highestPaid = Math.max(...paid.values());
  const highestShown = Math.max(...[...shown].map((key) => key.split("/").map(Number)).map(([mines, tiles]) => multiplier({ mines, tiles })));
  writeFileSync(
    `${here}../06-production/live-check.json`,
    JSON.stringify(
      {
        bets: lines.length,
        blocks: blocks.length,
        failures: liveFailures,
        won,
        lost: lines.length - won,
        multipliersShown: shown.size,
        multipliersPaid: paid.size,
        multipliersTotal: settingsTotal,
        highestPaid,
        highestShown,
        cashoutRepliesWithSinglePrecisionMultiplier: roundedInReply,
        payoutsWithFractionsBelowEightDecimals: payoutsBelowEightDecimals,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    `live bets         ${lines.length.toLocaleString("en-US")} bets in ${blocks.length} blocks, ${liveFailures} failures, ${paid.size} of ${settingsTotal} multipliers paid, highest ${highestPaid}×`,
  );
}

process.exit(failures || liveFailures ? 1 : 0);
