# RWH typology screening module

Supplementary module to:

> Oeishik, M.Z., Islam, M.T., Bhattacharya, P. (2026). A Typology-Based Scalable Framework for Rooftop Rainwater Harvesting to Improve Industrial Water Sustainability in Bangladesh's Textile Industry. *Water Resources and Industry*. https://doi.org/10.1016/j.wri.2026.100415

Live page: https://zarifoeishik22.github.io/rwh-typology-screening/

**Roof Rain Check** is a small web app. Enter a factory's workforce and total roof area, pick where it is (search any place, use your location, or keep the paper's Dhaka and Chattogram values), press Calculate, and it:

- places the factory in the paper's 3 × 3 typology (T1–T9) and gives a rain rating of one to three drops;
- shows its theoretical yearly coverage of non-potable demand, the zone (surplus, balanced, deficit), harvest, demand, groundwater not pumped and avoided pumping emissions;
- gives the roof area at which coverage would reach 100% (the harvest equation rearranged);
- makes a square share card (PNG) for social media, and a link that reopens the same result.
- outside the paper's two divisions, fetches the 1991–2020 ERA5 average rainfall and its monthly pattern from [Open-Meteo](https://open-meteo.com/) (CC BY 4.0), and shows rain caught against need month by month;
- estimates avoided pumping emissions for any Bangladesh division with the deep-tubewell factors of Maniruzzaman et al. (2025), Table 2; outside Bangladesh, emissions are not estimated.

Tabs: Check a factory, Your result, The 9 types, How it works (method, editable assumptions, limits), About (citation, data, privacy) and Feedback. Light and dark themes; zones are shown by drop count and text as well as colour. The calculation, fonts and images all run in the browser. Place searches and the chosen place's coordinates (rounded to about 1 km) go to Open-Meteo to fetch rainfall; workforce and roof figures are never sent. Open-Meteo's free tier is for non-commercial use and counts a 30-year request as many calls, so each visitor gets roughly a dozen look-ups a day; results are cached in the browser.

## Use

Open `index.html` in a browser, or serve the repository root with GitHub Pages.

**Feedback.** By default the Feedback form opens the visitor's email app with a pre-filled message. To receive feedback directly, create a form at a service such as Formspree and put its URL in `FEEDBACK_ENDPOINT` at the top of `assets/app.js`.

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
| `index.html` | The page and its tabs |
| `assets/app.js` | Interface: tabs, rain animation, loading screen, results, share card, feedback |
| `assets/app.css` | Styles, light and dark themes |
| `rwh_model.js` | The model, usable in the browser and in Node |
| `assets/og-card.png`, `assets/icon.svg` | Link-preview image and icon |
| `tests/` | Reference cases and validation script |
| `assets/fonts/` | Fredoka and Atkinson Hyperlegible Next, self-hosted (SIL Open Font License) |

## Citation

Please cite the paper above. `CITATION.cff` carries the same reference.

## Licence

MIT (code). The fonts are under the SIL Open Font License 1.1. The dataset is licensed separately on Mendeley Data.
