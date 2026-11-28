// Draws 05-simulation/simulation.svg from 05-simulation/simulation.json: the running RTP of the simulated rounds, the
// exact RTP it should settle on and the range the running RTP is expected to stay in (two standard errors).
// It also draws 05-simulation/outcome-deviation.svg: how far every outcome count is from its expected count, in
// standard deviations, against the normal curve these deviations should follow.
// Usage: node simulation-chart.mjs [path to simulation.json ...]   Without a path it redraws every audit.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const W = 860, H = 470, M = { left: 70, right: 160, top: 64, bottom: 104 };
const INK = "#0b0b0b", MUTED = "#52514e", GRID = "#e6e5e0", SURFACE = "#fcfcfb", SERIES = "#2a78d6", SERIES_2 = "#eb6834";
const pct = (x, digits = 2) => `${(x * 100).toFixed(digits)} %`;
const short = (n) => (n >= 1e6 ? `${n / 1e6}M` : n >= 1e3 ? `${n / 1e3}K` : `${n}`);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function simulationChart(sim) {
  const c = sim.convergence;
  if (!c?.points?.length) return null;
  const pts = c.points, first = pts[0].rounds, last = pts.at(-1).rounds;
  const exact = typeof c.exactRtp === "number" ? c.exactRtp : null;
  const sigma = typeof c.sigma === "number" && c.sigma > 0 ? c.sigma : null;
  const band = exact !== null && sigma !== null ? (n) => (2 * sigma) / Math.sqrt(n) : null;
  // The y range shows the line and, from a tenth of the way in, the expected range.
  const values = pts.map((p) => p.rtp);
  if (exact !== null) values.push(exact);
  if (band) for (const p of pts.slice(Math.floor(pts.length / 10))) values.push(exact + band(p.rounds), exact - band(p.rounds));
  let lo = Math.min(...values), hi = Math.max(...values);
  const pad = (hi - lo || 0.01) * 0.08; lo -= pad; hi += pad;
  const x = (n) => M.left + ((Math.log10(n) - Math.log10(first)) / (Math.log10(last) - Math.log10(first))) * (W - M.left - M.right);
  const y = (v) => M.top + ((hi - Math.min(Math.max(v, lo), hi)) / (hi - lo)) * (H - M.top - M.bottom);
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" role="img" aria-label="Running RTP of the simulation">`);
  out.push(`<rect width="${W}" height="${H}" rx="10" fill="${SURFACE}"/>`);
  out.push(`<text x="${M.left}" y="30" font-size="16" font-weight="600" fill="${INK}">Running RTP of the Simulation</text>`);
  out.push(`<text x="${M.left}" y="50" font-size="12.5" fill="${MUTED}">${esc(c.setting ?? "")}</text>`);
  // Grid: four horizontal lines and one vertical line per power of ten.
  for (let i = 0; i <= 4; i++) {
    const v = lo + ((hi - lo) * i) / 4;
    out.push(`<line x1="${M.left}" x2="${W - M.right}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="${GRID}" stroke-width="1"/>`);
    out.push(`<text x="${M.left - 8}" y="${(y(v) + 4).toFixed(1)}" font-size="11.5" fill="${MUTED}" text-anchor="end">${pct(v)}</text>`);
  }
  for (let e = Math.ceil(Math.log10(first)); e <= Math.floor(Math.log10(last)); e++) {
    const n = 10 ** e;
    out.push(`<line x1="${x(n).toFixed(1)}" x2="${x(n).toFixed(1)}" y1="${M.top}" y2="${H - M.bottom}" stroke="${GRID}" stroke-width="1"/>`);
    out.push(`<text x="${x(n).toFixed(1)}" y="${H - M.bottom + 18}" font-size="11.5" fill="${MUTED}" text-anchor="middle">${short(n)}</text>`);
  }
  out.push(`<text x="${(M.left + W - M.right) / 2}" y="${H - M.bottom + 38}" font-size="11.5" fill="${MUTED}" text-anchor="middle">simulated rounds (log scale)</text>`);
  if (band) {
    const up = pts.map((p) => `${x(p.rounds).toFixed(1)},${y(exact + band(p.rounds)).toFixed(1)}`);
    const down = pts.map((p) => `${x(p.rounds).toFixed(1)},${y(exact - band(p.rounds)).toFixed(1)}`).reverse();
    out.push(`<polygon points="${[...up, ...down].join(" ")}" fill="${SERIES}" fill-opacity="0.12"/>`);
  }
  if (exact !== null) {
    out.push(`<line x1="${M.left}" x2="${W - M.right}" y1="${y(exact).toFixed(1)}" y2="${y(exact).toFixed(1)}" stroke="${MUTED}" stroke-width="1"/>`);
    out.push(`<text x="${W - M.right + 10}" y="${(y(exact) - 6).toFixed(1)}" font-size="11.5" fill="${MUTED}">exact RTP ${pct(exact, 4)}</text>`);
  }
  out.push(`<polyline points="${pts.map((p) => `${x(p.rounds).toFixed(1)},${y(p.rtp).toFixed(1)}`).join(" ")}" fill="none" stroke="${SERIES}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`);
  const end = pts.at(-1);
  out.push(`<circle cx="${x(end.rounds).toFixed(1)}" cy="${y(end.rtp).toFixed(1)}" r="5" fill="${SERIES}" stroke="${SURFACE}" stroke-width="2"/>`);
  const below = exact !== null && end.rtp < exact;
  out.push(`<text x="${W - M.right + 10}" y="${(y(end.rtp) + (below ? 16 : exact !== null ? -20 : 4)).toFixed(1)}" font-size="12.5" font-weight="600" fill="${INK}">simulated ${pct(end.rtp, 4)}</text>`);
  const notes = [`${last.toLocaleString("en-US")} rounds`];
  if (band) notes.push("shaded: where the running RTP is expected to stay (two standard errors)");
  out.push(`<text x="${M.left}" y="${H - 36}" font-size="11.5" fill="${MUTED}">${esc(notes.join(" · "))}</text>`);
  if (typeof sim.chiSquared?.statistic === "number" && typeof sim.chiSquared?.z === "number") out.push(`<text x="${M.left}" y="${H - 16}" font-size="11.5" fill="${MUTED}">Distribution test: chi-squared ${sim.chiSquared.statistic.toFixed(1)} on ${sim.chiSquared.df} degrees of freedom, z ${sim.chiSquared.z.toFixed(2)}, ${sim.chiSquared.pass ? "passed" : "failed"}</text>`);
  out.push("</svg>");
  return out.join("\n") + "\n";
}

// Histogram of (observed - expected) / standard deviation over all outcomes with at least 5 expected rounds, in bins
// of a quarter standard deviation, with the normal curve for the same number of outcomes.
export function deviationChart(sim) {
  const obs = sim.counts?.observed, exp = sim.counts?.expected;
  if (!Array.isArray(obs) || !Array.isArray(exp) || obs.length !== exp.length) return null;
  const total = exp.reduce((a, b) => a + b, 0);
  const z = [];
  for (let i = 0; i < obs.length; i++) if (exp[i] >= 5) z.push((obs[i] - exp[i]) / Math.sqrt(exp[i] * (1 - exp[i] / total)));
  if (z.length < 12) return null;
  const Wd = 860, Hd = 430, m = { left: 70, right: 40, top: 64, bottom: 96 };
  const BIN = 0.25, LO = -4, HI = 4, bins = new Array((HI - LO) / BIN).fill(0);
  for (const v of z) bins[Math.min(bins.length - 1, Math.max(0, Math.floor((v - LO) / BIN)))] += 1;
  const pdf = (v) => Math.exp(-0.5 * v * v) / Math.sqrt(2 * Math.PI);
  const curve = (v) => z.length * BIN * pdf(v);
  const top = Math.max(...bins, curve(0)) * 1.1;
  const x = (v) => m.left + ((v - LO) / (HI - LO)) * (Wd - m.left - m.right);
  const y = (n) => Hd - m.bottom - (n / top) * (Hd - m.top - m.bottom);
  const within = (k) => ((z.filter((v) => Math.abs(v) <= k).length / z.length) * 100).toFixed(1);
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wd} ${Hd}" width="${Wd}" height="${Hd}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" role="img" aria-label="Deviation of every outcome from its expected count">`);
  out.push(`<rect width="${Wd}" height="${Hd}" rx="10" fill="${SURFACE}"/>`);
  out.push(`<text x="${m.left}" y="30" font-size="16" font-weight="600" fill="${INK}">Outcome Deviation</text>`);
  out.push(`<text x="${m.left}" y="50" font-size="12.5" fill="${MUTED}">${z.length.toLocaleString("en-US")} outcomes against the normal curve</text>`);
  out.push(`<line x1="${m.left}" x2="${Wd - m.right}" y1="${y(0)}" y2="${y(0)}" stroke="${GRID}" stroke-width="1"/>`);
  const bw = x(LO + BIN) - x(LO);
  bins.forEach((n, i) => {
    if (!n) return;
    const h = y(0) - y(n), bx = x(LO + i * BIN) + 1, w = bw - 2, r = Math.min(4, w / 2, h);
    out.push(`<path d="M${bx.toFixed(1)},${y(0).toFixed(1)} v${(-(h - r)).toFixed(1)} q0,${-r} ${r},${-r} h${(w - 2 * r).toFixed(1)} q${r},0 ${r},${r} v${(h - r).toFixed(1)} z" fill="${SERIES}"/>`);
  });
  const pts = [];
  for (let v = LO; v <= HI + 1e-9; v += 0.1) pts.push(`${x(v).toFixed(1)},${y(curve(v)).toFixed(1)}`);
  out.push(`<polyline points="${pts.join(" ")}" fill="none" stroke="${SERIES_2}" stroke-width="2" stroke-linejoin="round"/>`);
  for (let k = LO; k <= HI; k++) out.push(`<text x="${x(k).toFixed(1)}" y="${y(0) + 18}" font-size="11.5" fill="${MUTED}" text-anchor="middle">${k > 0 ? "+" : ""}${k === 0 ? "0" : k + "σ"}</text>`);
  // Legend: a swatch for the bars and a line key for the curve, text in ink.
  const ly = y(0) + 44;
  out.push(`<rect x="${m.left}" y="${ly - 9}" width="12" height="10" rx="2" fill="${SERIES}"/><text x="${m.left + 18}" y="${ly}" font-size="11.5" fill="${MUTED}">outcomes in each quarter of a standard deviation</text>`);
  out.push(`<line x1="${m.left + 330}" x2="${m.left + 346}" y1="${ly - 4}" y2="${ly - 4}" stroke="${SERIES_2}" stroke-width="2"/><text x="${m.left + 352}" y="${ly}" font-size="11.5" fill="${MUTED}">normal curve</text>`);
  out.push(`<text x="${m.left}" y="${Hd - 18}" font-size="12" fill="${INK}">${within(1)} % within 1σ · ${within(2)} % within 2σ · ${within(3)} % within 3σ   (a normal curve gives 68.3 %, 95.4 %, 99.7 %)</text>`);
  out.push("</svg>");
  return out.join("\n") + "\n";
}

export function writeSimulationChart(jsonPath) {
  const file = jsonPath instanceof URL ? fileURLToPath(jsonPath) : jsonPath;
  if (!existsSync(file)) return false;
  const sim = JSON.parse(readFileSync(file, "utf8"));
  const svg = simulationChart(sim), dev = deviationChart(sim);
  if (svg) writeFileSync(join(dirname(file), "simulation.svg"), svg);
  if (dev) writeFileSync(join(dirname(file), "outcome-deviation.svg"), dev);
  return Boolean(svg || dev);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = dirname(fileURLToPath(import.meta.url));
  let files = process.argv.slice(2);
  if (!files.length) for (const casino of readdirSync(root)) {
    const audits = join(root, casino, "audits");
    if (existsSync(audits)) for (const game of readdirSync(audits)) files.push(join(audits, game, "05-simulation", "simulation.json"));
  }
  let drawn = 0;
  for (const f of files) if (writeSimulationChart(f)) drawn += 1;
  console.log(`${drawn} charts drawn`);
}
