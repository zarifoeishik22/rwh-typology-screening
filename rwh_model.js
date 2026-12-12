/*
 * rwh_model.js — screening model for rooftop rainwater harvesting (RWH) in textile factories.
 *
 * Implements the typology framework of:
 *   Oeishik, M.Z., Islam, M.T., Bhattacharya, P. (2026). A Typology-Based Scalable Framework for
 *   Rooftop Rainwater Harvesting to Improve Industrial Water Sustainability in Bangladesh's Textile
 *   Industry. Water Resources and Industry. https://doi.org/10.1016/j.wri.2026.100415
 *
 * Works in the browser (global `RWH`) and in Node (`require('./rwh_model.js')`).
 * Pure functions, no dependencies, no network access.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RWH = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SFT_TO_M2 = 0.092903;

  // Modelling assumptions used in the paper.
  const PAPER_ASSUMPTIONS = Object.freeze({
    usableFraction: 0.9,        // usable roof = 0.9 x total digitised roof area
    runoffCoefficient: 0.85,    // C in Q = A x P x C
    litresPerPersonPerDay: 37.5, // upper-bound proxy within BNBC 2020 Table 8.5.1(d) industrial values
    workingDays: 312            // 37.5 L x 312 d = 11.7 m3 per worker per year
  });

  // Typology limits. Workforce bands follow DIFE categories A-C / D-H / I-L.
  // Roof size classes are Jenks natural breaks on TOTAL digitised roof area (m2).
  const WORKFORCE_LIMITS = Object.freeze({ lowMax: 100, mediumMax: 1000 });
  const ROOF_LIMITS_M2 = Object.freeze({ smallBelow: 1718.91, mediumBelow: 5109.46 });

  // Rainfall (BMD 20-year normals) and groundwater-pumping emission factors (kg CO2e per m3).
  // Central factor = midpoint of the DTW range in Maniruzzaman et al. (2025), Table 2.
  const REGIONS = Object.freeze({
    dhaka: Object.freeze({
      label: 'Dhaka division', rainfallMm: 1815.12885,
      efKgPerM3: 0.1985, efLow: 0.128, efHigh: 0.269
    }),
    chattogram: Object.freeze({
      label: 'Chattogram division', rainfallMm: 3031.31135,
      efKgPerM3: 0.1335, efLow: 0.002, efHigh: 0.265
    })
  });

  // Deep tubewell GHG emission rates by division (kg CO2e per m3), Maniruzzaman et al. (2025), Table 2.
  // The tool uses the midpoint, as the paper does for Dhaka and Chattogram.
  const BD_DIVISION_EF = Object.freeze({
    barishal:   Object.freeze({ label: 'Barishal',   low: 0.003, high: 0.104 }),
    chattogram: Object.freeze({ label: 'Chattogram', low: 0.002, high: 0.265 }),
    dhaka:      Object.freeze({ label: 'Dhaka',      low: 0.128, high: 0.269 }),
    khulna:     Object.freeze({ label: 'Khulna',     low: 0.002, high: 0.236 }),
    mymensingh: Object.freeze({ label: 'Mymensingh', low: 0.192, high: 0.340 }),
    rajshahi:   Object.freeze({ label: 'Rajshahi',   low: 0.186, high: 0.542 }),
    rangpur:    Object.freeze({ label: 'Rangpur',    low: 0.136, high: 0.215 }),
    sylhet:     Object.freeze({ label: 'Sylhet',     low: 0.004, high: 0.195 })
  });
  function divisionEF(key) {
    const d = BD_DIVISION_EF[key];
    return d ? { mid: (d.low + d.high) / 2, low: d.low, high: d.high } : null;
  }

  // Observed sample (n = 67): number of factories and median theoretical annual coverage (%) per typology.
  // T3 (Low-Large) was not observed.
  const SAMPLE = Object.freeze({
    T1: { n: 18, medianCoverage: 181.2 },
    T2: { n: 2,  medianCoverage: 264.0 },
    T3: { n: 0,  medianCoverage: null },
    T4: { n: 27, medianCoverage: 20.1 },
    T5: { n: 7,  medianCoverage: 96.8 },
    T6: { n: 2,  medianCoverage: 498.6 },
    T7: { n: 4,  medianCoverage: 5.7 },
    T8: { n: 3,  medianCoverage: 21.8 },
    T9: { n: 4,  medianCoverage: 52.2 }
  });

  const TYPOLOGY_LABELS = Object.freeze({
    T1: 'Low-Small', T2: 'Low-Medium', T3: 'Low-Large',
    T4: 'Medium-Small', T5: 'Medium-Medium', T6: 'Medium-Large',
    T7: 'High-Small', T8: 'High-Medium', T9: 'High-Large'
  });

  function workforceBand(workers) {
    if (workers <= WORKFORCE_LIMITS.lowMax) return 'Low';
    if (workers <= WORKFORCE_LIMITS.mediumMax) return 'Medium';
    return 'High';
  }

  function roofSizeClass(totalRoofM2) {
    if (totalRoofM2 < ROOF_LIMITS_M2.smallBelow) return 'Small';
    if (totalRoofM2 < ROOF_LIMITS_M2.mediumBelow) return 'Medium';
    return 'Large';
  }

  function typologyId(band, size) {
    const row = { Low: 0, Medium: 1, High: 2 }[band];
    const col = { Small: 1, Medium: 2, Large: 3 }[size];
    return 'T' + (row * 3 + col);
  }

  // Paper zones are defined on typology medians; here the same thresholds label a single result.
  function coverageBand(coveragePct) {
    if (coveragePct > 100) return 'Surplus';
    if (coveragePct >= 50) return 'Balanced';
    return 'Deficit';
  }

  /*
   * screen(input, options)
   *   input.workers      number of workers (> 0)
   *   input.roofAreaM2   TOTAL digitised roof area in m2 (> 0)   [or input.roofAreaSft]
   *   input.region       'dhaka' | 'chattogram' | 'custom'
   *   input.rainfallMm   required when region is 'custom'
   *   input.efKgPerM3    optional when region is 'custom' (emissions omitted if absent)
   *   options            overrides of PAPER_ASSUMPTIONS
   */
  function screen(input, options) {
    const a = Object.assign({}, PAPER_ASSUMPTIONS, options || {});
    const errors = [];

    let roofM2 = input.roofAreaM2;
    if (roofM2 === undefined && input.roofAreaSft !== undefined) roofM2 = input.roofAreaSft * SFT_TO_M2;
    const workers = input.workers;

    if (!(typeof workers === 'number' && isFinite(workers) && workers > 0)) errors.push('Enter a workforce above zero.');
    if (!(typeof roofM2 === 'number' && isFinite(roofM2) && roofM2 > 0)) errors.push('Enter a total roof area above zero.');

    let region = null, rainfallMm = null, ef = null, efLow = null, efHigh = null;
    if (input.region === 'custom') {
      rainfallMm = input.rainfallMm;
      if (!(typeof rainfallMm === 'number' && isFinite(rainfallMm) && rainfallMm > 0))
        errors.push('Enter mean annual rainfall (mm) for the custom location.');
      if (typeof input.efKgPerM3 === 'number' && isFinite(input.efKgPerM3) && input.efKgPerM3 >= 0) {
        ef = efLow = efHigh = input.efKgPerM3;
        if (typeof input.efLow === 'number' && typeof input.efHigh === 'number') { efLow = input.efLow; efHigh = input.efHigh; }
      }
    } else if (REGIONS[input.region]) {
      region = REGIONS[input.region];
      rainfallMm = region.rainfallMm; ef = region.efKgPerM3; efLow = region.efLow; efHigh = region.efHigh;
    } else {
      errors.push('Choose a location.');
    }

    if (errors.length) return { ok: false, errors };

    const band = workforceBand(workers);
    const size = roofSizeClass(roofM2);
    const id = typologyId(band, size);

    const usableM2 = roofM2 * a.usableFraction;
    const harvestM3 = usableM2 * (rainfallMm / 1000) * a.runoffCoefficient;                   // Q = A x P x C
    const demandM3 = workers * (a.litresPerPersonPerDay * a.workingDays / 1000);             // D
    const coveragePct = harvestM3 / demandM3 * 100;                                          // Q / D
    const substitutedM3 = Math.min(harvestM3, demandM3);                                     // S = min(Q, D)

    const kg = (f) => (f === null ? null : f * substitutedM3);
    const atPaper = Object.keys(PAPER_ASSUMPTIONS).every((k) => a[k] === PAPER_ASSUMPTIONS[k]);

    return {
      ok: true, errors: [],
      typology: id, typologyLabel: TYPOLOGY_LABELS[id], workforceBand: band, roofSize: size,
      totalRoofM2: roofM2, usableRoofM2: usableM2, rainfallMm,
      harvestM3, demandM3, coveragePct, coverageBand: coverageBand(coveragePct), substitutedM3,
      emissionKg: kg(ef), emissionKgLow: kg(efLow), emissionKgHigh: kg(efHigh),
      sample: SAMPLE[id], atPaperAssumptions: atPaper, assumptions: a
    };
  }

  // Total roof area (m2) at which theoretical annual coverage reaches targetPct.
  // The harvest equation rearranged; it is not a design or tank-sizing rule.
  function roofForCoverage(targetPct, workers, rainfallMm, options) {
    const a = Object.assign({}, PAPER_ASSUMPTIONS, options || {});
    const demandM3 = workers * (a.litresPerPersonPerDay * a.workingDays / 1000);
    return (targetPct / 100) * demandM3 / (a.usableFraction * (rainfallMm / 1000) * a.runoffCoefficient);
  }

  return {
    SFT_TO_M2, PAPER_ASSUMPTIONS, WORKFORCE_LIMITS, ROOF_LIMITS_M2, REGIONS, SAMPLE, TYPOLOGY_LABELS,
    workforceBand, roofSizeClass, typologyId, coverageBand, screen, roofForCoverage, BD_DIVISION_EF, divisionEF
  };
});
