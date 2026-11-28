// Reruns an audit and checks its evidence bundle.
//   npm run verify -- duel/dice     recomputes every bet, the exact RTP and the simulation of one game, then checks
//                                   that its files are the ones its manifest (audit.json) was written for
//   npm run verify                  checks the evidence bundle of every game against its manifest
//   npm run manifest                writes audit.json for every game (done by us when an audit changes)
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const CODES = { stake: "STK", shuffle: "SHF", duel: "DUE", gamdom: "GAM", rainbet: "RBT" };
const games = () => Object.keys(CODES).flatMap((casino) => readdirSync(join(root, casino, "audits")).filter((g) => statSync(join(root, casino, "audits", g)).isDirectory()).sort().map((game) => ({ casino, game, dir: join(root, casino, "audits", game) })));

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)])).filter((f) => !f.endsWith("audit.json") && !f.endsWith(".DS_Store")).sort();
}
// The hash of a file. A screenshot that Git LFS has not downloaded is a small pointer file that names the hash of
// the real image, so the bundle hash is the same with and without the images.
function fileHash(file) {
  const data = readFileSync(file);
  if (data.length < 300) {
    const pointer = data.toString("utf8").match(/^version https:\/\/git-lfs\.github\.com\/spec\/v1\noid sha256:([0-9a-f]{64})\n/);
    if (pointer) return pointer[1];
  }
  return createHash("sha256").update(data).digest("hex");
}
// The bundle hash: SHA-256 over one line per file, "<file hash>  <path inside the game folder>".
const bundleHash = (dir) => createHash("sha256").update(files(dir).map((f) => `${fileHash(f)}  ${relative(dir, f).split("\\").join("/")}\n`).join("")).digest("hex");

function manifest({ casino, game, dir }) {
  const read = (f) => (existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), "utf8")) : null);
  const history = read("09-history/history.json"), index = read("07-evidence/index.json"), payouts = read("04-rtp-payouts/payouts.json"), sim = read("05-simulation/simulation.json");
  const started = history?.[0]?.date ?? null;
  const shots = index?.screenshots ?? [];
  return {
    auditId: `FG-PF-${(started ?? "2026-11").slice(0, 7)}-${CODES[casino]}-${game.toUpperCase()}-001`,
    casino, game, revision: 1, status: "Audited", started,
    statedRtp: payouts?.statedRtp?.value ?? null,
    scripts: ["02-rng/verify.mjs", "04-rtp-payouts/rtp.mjs", "05-simulation/simulate.mjs"].filter((s) => existsSync(join(dir, s))),
    simulationRounds: sim?.rounds ?? null,
    screenshots: shots.filter((s) => !s.na).length,
    notApplicable: shots.filter((s) => s.na).map((s) => ({ file: s.file, reason: s.na })),
    files: files(dir).length,
    bundleHash: bundleHash(dir),
  };
}

const arg = process.argv[2];
if (arg === "--manifest") {
  const all = games().map((g) => { const m = manifest(g); writeFileSync(join(g.dir, "audit.json"), JSON.stringify(m, null, 2) + "\n"); return m; });
  writeFileSync(join(root, "audits.json"), JSON.stringify(all.map(({ auditId, casino, game, status, started, bundleHash }) => ({ auditId, casino, game, status, started, bundleHash })), null, 2) + "\n");
  console.log(`${all.length} manifests written`);
} else {
  const wanted = arg ? games().filter((g) => `${g.casino}/${g.game}` === arg) : games();
  if (!wanted.length) { console.error(`No audit "${arg}". Use <casino>/<game>, for example duel/dice.`); process.exit(1); }
  let failed = 0;
  for (const g of wanted) {
    // The bundle is checked first: the rerun below writes a fresh simulation, which changes the bundle.
    const m = existsSync(join(g.dir, "audit.json")) ? JSON.parse(readFileSync(join(g.dir, "audit.json"), "utf8")) : null;
    const ok = m && m.bundleHash === bundleHash(g.dir);
    if (!ok) failed += 1;
    if (arg) {
      const run = spawnSync(process.execPath, [join(g.dir, "run.mjs")], { stdio: "inherit" });
      if (run.status !== 0) failed += 1;
    }
    if (arg || !ok) console.log(`${g.casino}/${g.game}  ${m?.auditId ?? "no manifest"}  bundle ${ok ? "matches" : "DIFFERS from the manifest"}`);
  }
  if (!arg) console.log(`${wanted.length - failed} of ${wanted.length} evidence bundles match their manifest`);
  if (failed) process.exit(1);
}
