// Stake Mines, step 2 of 3: the exact chances and RTP, written to this folder. Run: node stake/audits/mines/04-rtp-payouts/rtp.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TILES, enumerate, inputsPerIndex, mineChanceByTile } from "../../../provably-fair/mines.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));

// Exact chance and RTP of all 300 settings. The chance depends very slightly on which tiles are opened, so every
// setting has a lowest and a highest value that hold for every choice of tiles.
const exact = [];
for (let mines = 1; mines < TILES; mines++) for (let tiles = 1; tiles <= TILES - mines; tiles++) exact.push(enumerate({ mines, tiles }));
const minRtp = Math.min(...exact.map((e) => e.minRtp));
const maxRtp = Math.max(...exact.map((e) => e.maxRtp));
const chanceOneMine = mineChanceByTile(1);
writeFileSync(
  `${here}rtp-by-config.csv`,
  "mines,tiles,statedChance,minChance,maxChance,multiplier,minRtp,maxRtp\n" +
    exact.map((e) => [e.mines, e.tiles, e.statedChance, e.minChance, e.maxChance, e.multiplier, e.minRtp, e.maxRtp].join(",")).join("\n") +
    "\n",
);
writeFileSync(
  `${here}enumeration.json`,
  JSON.stringify(
    {
      tiles: TILES,
      settings: exact.length,
      inputsPerFloat: 2 ** 32,
      inputsPerIndexFirstMine: Object.fromEntries([...new Set(inputsPerIndex(TILES))].map((n) => [n, inputsPerIndex(TILES).filter((c) => c === n).length])),
      mineChanceByTileWithOneMine: { lowest: Math.min(...chanceOneMine), highest: Math.max(...chanceOneMine) },
      minMultiplier: Math.min(...exact.map((e) => e.multiplier)),
      maxMultiplier: Math.max(...exact.map((e) => e.multiplier)),
      minRtp,
      maxRtp,
    },
    null,
    2,
  ) + "\n",
);
console.log(`enumeration       ${exact.length} settings, RTP ${(minRtp * 100).toFixed(6)}% to ${(maxRtp * 100).toFixed(6)}%`);

