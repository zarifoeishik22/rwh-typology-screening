# RWH typology screening module

Supplementary module to:

> Oeishik, M.Z., Islam, M.T., Bhattacharya, P. (2026). A Typology-Based Scalable Framework for Rooftop Rainwater Harvesting to Improve Industrial Water Sustainability in Bangladesh's Textile Industry. *Water Resources and Industry*. https://doi.org/10.1016/j.wri.2026.100415

Live page: https://zarifoeishik22.github.io/rwh-typology-screening/

A single static web page. Enter a factory's workforce and total roof area, choose Dhaka or Chattogram (or supply a rainfall figure), and it:

- places the factory in the paper's 3 × 3 typology matrix, shown with the sample size and median coverage of each type;
- returns its theoretical annual coverage of non-potable demand, the zone (surplus, balanced, deficit), harvest, demand and avoided groundwater-pumping emissions;
- gives the total roof area at which coverage would reach 50% and 100% (the harvest equation rearranged).

Three factories from the study can be loaded as examples, and the inputs are kept in the address so a result can be shared as a link. Nothing is sent anywhere: the page, its font and the model all run in your browser.

## Use

Open `index.html` in a browser, or serve the repository root with GitHub Pages.

## What it computes

| Step | Rule |
|---|---|
| Workforce band | Low ≤ 100 workers (DIFE categories A–C), Medium 101–1,000 (D–H), High ≥ 1,001 (I–L) |
| Roof size class | On **total** digitised roof area: Small < 1,718.91 m², Medium < 5,109.46 m², otherwise Large (Jenks natural breaks) |
| Typology | 3 × 3 matrix, T1 = Low-Small … T9 = High-Large |
| Usable roof | 0.9 × total roof area |
| Harvest | Q = A × P × C, with C = 0.85 |
| Demand | D = workers × 37.5 L × 312 days = 11.7 m³ per worker per year |
| Coverage | Q / D × 100 |
| Substituted volume | S = min(Q, D) |
| Emissions | emission factor × S |

Defaults: rainfall 1,815 mm (Dhaka) and 3,031 mm (Chattogram), Bangladesh Meteorological Department 20-year normals. Emission factors 0.1985 (Dhaka) and 0.1335 (Chattogram) kg CO₂e per m³, the midpoints of the deep-tubewell ranges in Maniruzzaman et al. (2025), Table 2; the displayed range uses the lower and upper bounds. Every assumption can be changed in the page and reset to the paper values.

## Limits

- Coverage is a **theoretical annual** figure. There is no storage and no monthly balance. A value above 100% means annual harvest exceeds annual demand, not that demand is met all year: 70–80% of rainfall falls between June and October.
- The 37.5 L per worker per day figure is an upper-bound proxy within BNBC 2020 Table 8.5.1(d) industrial values (25 L restricted, 40 L full facilities), which are total domestic requirements.
- Typologies were derived from 67 textile factories in the Dhaka and Chattogram regions. Outside those divisions or sectors the output is an extrapolation. T3 (Low-Large) was not observed, and T2 and T6 each rest on two factories.
- The paper defines the Surplus, Balanced and Deficit zones on typology medians. For a single factory the page applies the same thresholds as an indicative label.
- The module screens where a system is worth designing. It does not size tanks or replace a site assessment.

## Validation

`tests/validate.js` re-runs the model on the 67 factories (`tests/reference_cases.csv`: division, workforce, roof area in sft, and the values from the published dataset) and checks typology, coverage and emissions factory by factory, the typology counts and median coverages, the 26.0 t CO₂e per year total (range 14.3–37.7), the class boundaries and input validation.

```
node tests/validate.js
```

Factory names are not included; the full dataset is at https://doi.org/10.17632/w8c435r5ds.2.

## Files

| File | Purpose |
|---|---|
| `index.html` | The page |
| `rwh_model.js` | The model, usable in the browser and in Node |
| `tests/` | Reference cases and validation script |
| `assets/fonts/` | Atkinson Hyperlegible Next, self-hosted (SIL Open Font License, `OFL.txt`) |

## Citation

Please cite the paper above. `CITATION.cff` carries the same reference.

## Licence

MIT (code). The font is under the SIL Open Font License 1.1. The dataset is licensed separately on Mendeley Data.
