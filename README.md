# EPHEMERIS — A Living Observatory & Interactive Celestial Atlas

A museum-grade, **100% static**, zero-dependency interactive astronomical observatory configured to publish directly **from a branch (`main` → `/docs`)** on **free GitHub Pages** — no custom GitHub Actions workflow or build step required.

## Repository Structure

```text
ephemeris/
├── docs/                  # GitHub Pages publishing source (branch: main, folder: /docs)
│   ├── .nojekyll          # Disables Jekyll so static assets serve verbatim
│   ├── index.html         # Main observatory entry point
│   ├── 404.html           # Custom subpath-aware 404 page
│   ├── manifest.webmanifest
│   ├── sw.js              # Subpath-scoped offline-first Service Worker
│   ├── robots.txt
│   ├── sitemap.xml
│   ├── assets/            # Optimized WebP archival plates & PWA icons
│   ├── styles/            # Vanilla CSS HSL tokens (Vellum, Starlight, Red-Light)
│   └── src/               # Zero-dependency ES Modules (astronomy, physics, UI)
├── tests/                 # Local-only verification suite (never published to Pages)
├── package.json           # Zero runtime deps; local verification & serve scripts
├── LICENSE                # MIT License
└── README.md
```

## Interactive Chapters

1. **Chapter I — The Living Heliocentric Orrery**: Solves NASA/JPL J2000.0 mean orbital elements and centennial rates via Newton–Raphson Kepler iteration across **1600–2400 AD** for all 8 planets, 1 Ceres, 134340 Pluto, and 1P/Halley (with anti-solar ion tail). Includes Heliocentric/Geocentric frames, vis-viva orbital velocities, historical epochs (Apollo 11, Voyager 2 Grand Tour, 2020 Great Conjunction, 2024 Total Eclipse, 2061 Halley Perihelion), and opt-in Web Audio *Harmonices Mundi* harmonics.
2. **Chapter II — Celestial Planisphere & Bortle Simulator**: Real-time stereographic sky projection for any coordinate on Earth with 220+ Hipparcos/Yale bright stars (physically calibrated B−V blackbody star tints), 32 constellations, 45 Messier/NGC deep-sky objects, IAU Galactic Milky Way veil, Saemundsson atmospheric refraction, Bortle Class 1–9 light pollution filtering, and one-click client-side **1800px PNG** and **scalable Vector SVG** star chart exports.
3. **Chapter III — Symplectic N-Body Gravity Lab & Hohmann Transfer Planner**: Time-reversible Velocity-Verlet gravitational integrator conserving total mechanical energy and angular momentum across 6 classic choreographies (including the Chenciner–Montgomery Three-Body Figure-8 and Lagrange L4/L5 Trojans), interactive click-and-drag slingshot launcher with live predicted trajectory and potential field overlay, plus an animated Hohmann Transfer $\Delta v$ Mission Planner.
4. **Chapter IV — Lunar Phase Lithography & Solar Analemma**: Composites an exact mathematical curved shadow terminator directly onto archival selenographic steel-plate lithography alongside an interactive 12-month Full Moon lunation calendar, annual figure-8 Solar Analemma, Equation of Time harmonic decomposition, and 24-hour twilight balance bar.
5. **Chapter V — Local-First Field Observer’s Journal**: Searchable 45-object Messier/NGC catalog with live *"Above 10° Now"* horizon filtering, checklist completion tracking, and private browser-local IndexedDB observing logs with lossless **JSON**, **Markdown**, and **CSV** export & import.
6. **Chapter VI — Colophon & Static Compliance Ledger**: Universal `⌘K` / `Ctrl+K` / `/` Command Palette, 3 authentic viewing modes (**Archival Vellum**, **Starlight Ink**, and astronomer **Red-Light Night Vision**), stateless URL-hash permalink sharing, and live resource/offline diagnostics.

## Free GitHub Pages Branch-Publishing Compliance

| GitHub Pages Constraint | EPHEMERIS Architecture |
|---|---|
| **Publishing from a branch** | Single `main` branch publishing solely the isolated `/docs` folder (no custom GitHub Actions Pages workflow) |
| **Static files only** (no PHP/Python/Ruby backend) | 100% client-side HTML5, Vanilla CSS & ES Modules inside `docs/`; test scripts stay outside `/docs` |
| **No Jekyll mangling** | `docs/.nojekyll` at the top level of the publishing source disables Jekyll processing |
| **Zero symbolic links** | Audited by `npm run audit:pages` (required for branch-based GitHub Pages publishing) |
| **Non-commercial / Free Terms** | Open-source MIT educational & scientific observatory; zero commerce, auth, cookies, or trackers |
| **≤ 1 GB site limit & 100 GB/mo bandwidth cap** | ~1.14 MB total published footprint in `/docs` (~0.11% of 1 GB limit) + Service Worker caching |
| **10 builds/hr branch limit & 10 min timeout** | Zero build step — pushing static files in `/docs` deploys rapidly; batch commits to stay under 10 pushes/hr |
| **Project subpath hosting (`/<repo>/`)** | 100% relative `./` asset URLs, subpath-scoped `docs/sw.js`, and subpath-aware `docs/404.html` |

## Local Verification & Preview

```bash
# 1. Run astronomical accuracy & symplectic conservation unit tests (Node 20+)
npm test

# 2. Run branch-publishing GitHub Pages compliance, symlink, subpath & size-budget audit
npm run audit:pages

# 3. Preview the exact /docs publishing folder locally
npm run serve
```

## Deploying to Free GitHub Pages (From a Branch)

Follow GitHub's official [Publishing from a branch](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-from-a-branch) workflow:

1. Create a **public** repository on GitHub (e.g., `ephemeris` or `<username>.github.io`).
2. Push the `main` branch of this repository from an account with admin permissions and a verified email address.
3. On GitHub, open your repository and navigate to **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
5. Under **Branch**, select **`main`** in the branch dropdown and **`/docs`** in the folder dropdown.
6. Click **Save**.

GitHub Pages will publish the contents of `/docs` directly to `https://<username>.github.io/<repo>/` (or `https://<username>.github.io/` for a user/organization site) whenever commits are pushed to `main`. Do not remove the `/docs` directory while `/docs` is selected as your publishing source.
