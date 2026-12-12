// Reproduces the paper's 67-factory results with rwh_model.js.
// Run:  node tests/validate.js
'use strict';
const fs = require('fs');
const path = require('path');
const RWH = require('../rwh_model.js');

const lines = fs.readFileSync(path.join(__dirname, 'reference_cases.csv'), 'utf8').trim().split(/\r?\n/);
const head = lines[0].split(',');
const rows = lines.slice(1).map((l) => {
  const v = l.split(',');
  const o = {};
  head.forEach((h, i) => (o[h] = v[i]));
  return o;
});

let failures = 0;
const fail = (msg) => { failures++; console.error('FAIL  ' + msg); };
const near = (a, b, tol) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

// 1. Factory-by-factory agreement with the dataset (Mendeley Data v2 workbook).
const byType = {};
let totalKg = 0, totalLow = 0, totalHigh = 0;
rows.forEach((r) => {
  const res = RWH.screen({
    workers: Number(r.workforce),
    roofAreaSft: Number(r.roof_area_sft),
    region: r.division.toLowerCase()
  });
  if (!res.ok) return fail(r.id + ' returned errors: ' + res.errors.join('; '));
  if (res.typology !== r.expected_typology) fail(`${r.id} typology ${res.typology} != ${r.expected_typology}`);
  if (!near(res.coveragePct, Number(r.expected_coverage_pct), 1e-9)) fail(`${r.id} coverage ${res.coveragePct} != ${r.expected_coverage_pct}`);
  if (!near(res.emissionKg, Number(r.expected_emission_kg), 1e-9)) fail(`${r.id} emission ${res.emissionKg} != ${r.expected_emission_kg}`);
  (byType[res.typology] = byType[res.typology] || []).push(res.coveragePct);
  totalKg += res.emissionKg; totalLow += res.emissionKgLow; totalHigh += res.emissionKgHigh;
});

// 2. Typology counts and median coverage (paper Section 3 / Figure 6).
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
Object.keys(RWH.SAMPLE).forEach((t) => {
  const exp = RWH.SAMPLE[t], got = byType[t] || [];
  if (got.length !== exp.n) fail(`${t} n ${got.length} != ${exp.n}`);
  if (exp.n && Math.abs(median(got) - exp.medianCoverage) > 0.05) fail(`${t} median ${median(got).toFixed(2)} != ${exp.medianCoverage}`);
});

// 3. Total avoided-pumping emissions: 26.0 t CO2e/yr (range 14.3-37.7 across factor bounds).
const t = totalKg / 1000, lo = totalLow / 1000, hi = totalHigh / 1000;
if (Math.abs(t - 26.0) > 0.05) fail(`total ${t.toFixed(3)} t != 26.0`);
if (Math.abs(lo - 14.3) > 0.05 || Math.abs(hi - 37.7) > 0.05) fail(`range ${lo.toFixed(2)}-${hi.toFixed(2)} != 14.3-37.7`);

// 4. Class boundaries follow the workbook formulas (strict "<" for roof limits).
const eq = (a, b, m) => { if (a !== b) fail(`${m}: ${a} != ${b}`); };
eq(RWH.workforceBand(100), 'Low', 'workers 100');
eq(RWH.workforceBand(101), 'Medium', 'workers 101');
eq(RWH.workforceBand(1000), 'Medium', 'workers 1000');
eq(RWH.workforceBand(1001), 'High', 'workers 1001');
eq(RWH.roofSizeClass(1718.909), 'Small', 'roof 1718.909');
eq(RWH.roofSizeClass(1718.91), 'Medium', 'roof 1718.91');
eq(RWH.roofSizeClass(5109.46), 'Large', 'roof 5109.46');
eq(RWH.coverageBand(100), 'Balanced', 'coverage 100');
eq(RWH.coverageBand(100.01), 'Surplus', 'coverage 100.01');
eq(RWH.coverageBand(50), 'Balanced', 'coverage 50');
eq(RWH.coverageBand(49.99), 'Deficit', 'coverage 49.99');

// 5. roofForCoverage inverts the harvest equation.
[50, 100].forEach((pct) => {
  const roof = RWH.roofForCoverage(pct, 649, RWH.REGIONS.dhaka.rainfallMm);
  const back = RWH.screen({ workers: 649, roofAreaM2: roof, region: 'dhaka' }).coveragePct;
  if (!near(back, pct, 1e-9)) fail(`roofForCoverage(${pct}) round trip gives ${back}`);
});

// 6. Division emission factors: midpoints reproduce the paper's Dhaka and Chattogram values.
['dhaka', 'chattogram'].forEach((k) => {
  const e = RWH.divisionEF(k);
  if (!near(e.mid, RWH.REGIONS[k].efKgPerM3, 1e-12)) fail(`${k} midpoint ${e.mid} != ${RWH.REGIONS[k].efKgPerM3}`);
  if (e.low !== RWH.REGIONS[k].efLow || e.high !== RWH.REGIONS[k].efHigh) fail(`${k} bounds differ`);
});
if (Object.keys(RWH.BD_DIVISION_EF).length !== 8) fail('expected 8 divisions');
const sy = RWH.divisionEF('sylhet');
const custom = RWH.screen({ workers: 300, roofAreaM2: 2000, region: 'custom', rainfallMm: 4000, efKgPerM3: sy.mid, efLow: sy.low, efHigh: sy.high });
if (!custom.ok || custom.emissionKgLow >= custom.emissionKgHigh) fail('custom division range not applied');

// 7. Input validation.
if (RWH.screen({ workers: 0, roofAreaM2: 100, region: 'dhaka' }).ok) fail('zero workers accepted');
if (RWH.screen({ workers: 10, roofAreaM2: -5, region: 'dhaka' }).ok) fail('negative roof accepted');
if (RWH.screen({ workers: 10, roofAreaM2: 100, region: 'custom' }).ok) fail('custom region without rainfall accepted');

console.log(`${rows.length} factories checked; total ${t.toFixed(2)} t CO2e/yr (range ${lo.toFixed(1)}-${hi.toFixed(1)}).`);
if (failures) { console.error(failures + ' check(s) failed.'); process.exit(1); }
console.log('All checks passed.');
