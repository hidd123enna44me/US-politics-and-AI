# US Politics & AI — Interactive Data & Econometric Explorer

**Live App:** [https://hidd123enna44me.github.io/US-politics-and-AI/](https://hidd123enna44me.github.io/US-politics-and-AI/)

An interactive geospatial visualization and live regression workbench exploring the relationship between **AI data center infrastructure**, **AI software adoption**, **demographics/energy costs**, and **U.S. elections (2020–2026)** across **3,142 counties**, **51 states**, **11 ISO/RTO grid regions**, and **924 CBSAs**.

---

## Key Features

- **Multi-Level Albers USA Choropleth:** Switch seamlessly between **Counties (3,142)**, **States (51)**, **Grid Regions (11)**, and **Metro/Micro Clusters (924 CBSAs)** with pre-projected TopoJSON boundaries and rich hover tooltips + pinned county/region detail drawers.
- **60+ Indicators Across 9 Groups:**
  - **2026 Midterms & Electoral Shifts:** House, Senate, Governor vote shares, `2022 → 2026` & `2024 → 2026` Democratic vs. Republican vote shifts, and voter turnout changes.
  - **Data Center Infrastructure:** Operating, under-construction, and planned megawatts (`ICARUS`), per-capita/per-sq-mi intensity, `1,239` IM3 buildings, `135` IM3 campuses, and `466` Atlas AI projects.
  - **AI Adoption & Usage:** County-level Microsoft AI Diffusion (`2026 Q1`), state-level Anthropic Claude Usage Index (`Jun 2026`), and U.S. Census BTOS business/employee AI adoption (`2026`).
  - **Demographics, Education & Energy:** College attainment (`Bachelor's+`, `Some College`), age cohorts (`18–24`, `25–44`, `65+`), broadband access, income, poverty, unemployment, EIA electricity rates, EPA eGRID CO₂, and drought exposure.
  - **2026 Local Ballot Measures:** Overlay of 17 November 2026 municipal data center ban/moratorium/cap referenda.
- **Study Filters & Threshold Sliders:** Filter dynamically by ISO/RTO grid region, hyperscale operator, minimum MW threshold, minimum population (`0–1M`), and minimum population density (`0–2,000/sq mi`).
- **Interactive Regression & Plotting Workbench:**
  - Non-occluding docked panel (`Right` or `Bottom`) wired directly to the map.
  - Supports **Bivariate OLS**, **Population-Weighted OLS (WLS)**, **Quadratic (Degree 2)**, **Log-Linear**, and **Multivariate OLS** with up to **19 control covariates** (`Demographics & Ed.` and `Full Controls` presets).
  - Live **$R^2$ Decomposition Table** (comparing `X` alone vs. controls-only vs. full model and reporting unique $\Delta R^2$ + Partial $R^2$).
  - Interactive D3/SVG **Scatter + Fitted Curve**, **Residuals**, **X/Y Histogram**, and **Binned Quantile Box Plots** with drag-to-brush selection, $\pm 2\text{ SE}$ outlier detection, hover-to-highlight, and click-to-zoom map filtering.

---

## Quick Start

```bash
npm install
npm run dev      # Start local Vite dev server
npm run build    # Type-check (tsc -b) and build production bundle to dist/
npm run test:unit
```

---

## Licensing & Attribution

- **Original Project Content (Code, Visualizations, Text & Compilation):** Licensed under [CC BY-NC 4.0](LICENSE) (Creative Commons Attribution-NonCommercial 4.0 International).
- **Bundled Datasets (`public/data/`):** Derived from U.S. Federal Public Domain, MIT, BSD-2-Clause, CC BY 4.0, ODbL 1.0 (OpenStreetMap), and academic/non-commercial sources. Please read [`DATA_LICENSES.md`](DATA_LICENSES.md) for required attributions, legal disclaimers, and non-commercial research terms before redistributing.
