# Data Sources, Attributions & License Notices

All original application code, visualizations, compiled data schemas, and documentation in this repository are licensed under [CC BY-NC 4.0](LICENSE) (Attribution-NonCommercial 4.0 International). The pre-processed third-party datasets bundled in `public/data/` incorporate open, academic, and U.S. government public-domain sources; every third-party dataset retains its original license and terms, detailed below.

> **Non-Commercial & Academic Notice:** This web application is published strictly for academic research and educational exploration. Certain included sources (such as County Health Rankings & Roadmaps) permit personal, educational, research, and non-profit reuse and restrict commercial use without prior permission.

---

## 1. Data Center Infrastructure & Grid Boundary Datasets

### Johns Hopkins ICARUS / NREL Speed2Power Capacity Data
- **Metrics:** County operating, under-construction, and planned MW capacity (`mwT`, `mwO`, `mwC`, `mwP`, `mwCap`, `mwDens`, etc.).
- **Source:** Johns Hopkins University ICARUS Initiative (`HopkinsICARUS/ICARUS-PJM-Dataset`), [https://github.com/HopkinsICARUS/ICARUS-PJM-Dataset](https://github.com/HopkinsICARUS/ICARUS-PJM-Dataset).
- **License:** **CC BY 4.0** (Data) / **MIT** (Code).

### PNNL IM3 Open Source Data Center Atlas & Electricity Entity Boundaries
- **Files / Metrics:** `public/data/im3_campuses.json`, `public/data/im3_buildings.json`, `public/data/im3_points.json`, and Balancing Authority / NERC region boundaries.
- **Source:** Pacific Northwest National Laboratory (PNNL) / Battelle Memorial Institute (`IMMM-SFA/datacenter-atlas`, `IMMM-SFA/electricity_entity_boundaries`).
- **License:** **BSD-2-Clause License**, Copyright (c) 2025, Battelle Memorial Institute.
- **Required BSD-2-Clause Conditions & Disclaimer:**
  > Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer. Neither the name Battelle Memorial Institute or Battelle may be used in any form whatsoever without express written consent.
  > THIS SOFTWARE/DATA IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL BATTELLE OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE/DATA, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

### Data Center Atlas (`kiankyars/datacenter-atlas`)
- **File:** `public/data/atlas_projects.json` (adapted/projected schema from `projects.csv`, snapshot retrieved November 2026).
- **Attribution:** Data Center Atlas (Kian Kyars), [https://kiankyars.github.io/datacenter-atlas/](https://kiankyars.github.io/datacenter-atlas/), **CC BY 4.0** (schema/data modified for interactive Albers USA map projection).
- **OpenStreetMap Geometry Notice (ODbL 1.0):** Project locators derived from OpenStreetMap retain their source terms and are licensed under the **Open Database License (ODbL) 1.0** (share-alike terms apply to public derivative databases of those OSM-derived geometries):
  - Data © OpenStreetMap contributors — [https://www.openstreetmap.org/copyright](https://www.openstreetmap.org/copyright).
- **Required City of Chicago Data Notice (Digital Realty 330 East Cermak record):**
  - Attribution: City of Chicago | Terms: [https://www.chicago.gov/city/en/narr/foia/data_disclaimer.html](https://www.chicago.gov/city/en/narr/foia/data_disclaimer.html)
  - Disclaimer:
    > “This site provides applications using data that has been modified for use from its original source, www.cityofchicago.org, the official website of the City of Chicago. The City of Chicago makes no claims as to the content, accuracy, timeliness, or completeness of any of the data provided at this site. The data provided at this site is subject to change at any time. It is understood that the data provided at this site is being used at one’s own risk.”

---

## 2. AI Usage & Adoption Datasets

### Microsoft AI Diffusion Report (2026 Q1)
- **Metrics:** County and state generative AI user share (`aiUserPct`).
- **Source:** Microsoft AI for Good Lab / AI Economy Institute ([https://github.com/microsoft/ai-diffusion-report](https://github.com/microsoft/ai-diffusion-report)).
- **License:** **MIT License**, Copyright (c) 2026 Microsoft.

### Anthropic Economic Index (June 2026 Release)
- **Metrics:** State Claude AI per-capita usage index (`claudeIdx`) and work-related use share (`claudeWorkPct`).
- **Source:** Anthropic (`Anthropic/EconomicIndex` on Hugging Face: [https://huggingface.co/datasets/Anthropic/EconomicIndex](https://huggingface.co/datasets/Anthropic/EconomicIndex)).
- **License:** **CC BY 4.0** (Data) / **MIT** (Code).

### U.S. Census Bureau Business Trends and Outlook Survey (BTOS, Late 2026)
- **Metrics:** State business AI adoption (`btosAiBizPct`) and employee generative AI usage (`btosGenAiPct`).
- **Source:** U.S. Census Bureau ([https://www.census.gov/hfp/btos/downloads.html](https://www.census.gov/hfp/btos/downloads.html)).
- **License:** **U.S. Federal Public Domain**.

---

## 3. Election Returns & Local Ballot Measures

### 2022 & 2026 U.S. House, Senate, and Governor Returns
- **Source:** `ExJtac/v-map` ([https://github.com/ExJtac/v-map](https://github.com/ExJtac/v-map)) & MIT Election Data and Science Lab (MEDSL) 2022 official precinct returns (`MEDSL/2022-elections-official`).
- **License:** **MIT License** (`Copyright (c) 2026 CAS-TX` for `v-map`) / Open Academic Election Data (MEDSL). Note: 2026 midterm returns reflect November 2026 reported results prior to full final state certification.

### 2020 & 2024 County Presidential Election Results
- **Source:** Tony McGovern (`tonmcg/US_County_Level_Election_Results_08-24`, [https://github.com/tonmcg/US_County_Level_Election_Results_08-24](https://github.com/tonmcg/US_County_Level_Election_Results_08-24)).
- **License:** **MIT License** (repository compiling public factual election results for academic research).

### November 2026 Local Data Center Ballot Measures
- **File:** `public/data/ballot_measures_2026.json`.
- **License:** Public factual election outcomes compiled for academic study.

---

## 4. Socioeconomic, Demographic, Energy & Environmental Controls

### U.S. Federal Government Public Domain Sources
- **U.S. Census Bureau:** Population & Migration (`CO-EST2023`), Age/Sex Cohorts (`CC-EST2023`), Poverty & Median Income (`SAIPE 2022`), Land Area (`2024 Gazetteer`), Metro/Micro Delineation (`OMB CBSA 2023`). — **Public Domain**.
- **USDA Economic Research Service (ERS):** Rural-Urban Continuum Codes (`RUCC 2023`), Educational Attainment (`1970–2023` / ACS 2019–2023: `pctBach`, `pctSomeColl`), Unemployment Rate (`2000–2023`: `unemp23`). — **Public Domain**.
- **U.S. Energy Information Administration (EIA):** Form `861M` residential/industrial electricity rates and load changes. — **Public Domain**.
- **U.S. Environmental Protection Agency (EPA):** `eGRID 2023` regional CO₂ emission rates and renewable generation shares. — **Public Domain**.
- **National Drought Mitigation Center (NDMC-UNL / USDM):** `2024–2025` county drought severity statistics (`droughtD1`). — **Public Open Data**.

### County Health Rankings & Roadmaps (2025)
- **Metric:** County household broadband access (`pctBroadband`).
- **Source:** University of Wisconsin Population Health Institute (UWPHI), *County Health Rankings & Roadmaps 2025 Analytic Data* ([https://www.countyhealthrankings.org](https://www.countyhealthrankings.org)).
- **Terms:** Provided under UWPHI Terms of Use for **personal, educational, research, and non-profit purposes** with attribution and without implied endorsement by UWPHI or the University of Wisconsin.

---

## 5. Software Libraries
React, Vite, Tailwind CSS, D3 (`d3-geo`, `d3-scale`, `d3-scale-chromatic`, `d3-selection`, `d3-transition`, `d3-zoom`), Lucide Icons (`lucide-react`), `topojson-client`, and `us-atlas` (MIT / ISC licenses; U.S. Census Cartographic Boundary Files in `us-atlas` are Public Domain).
