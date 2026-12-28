# Open Illustration Growth & Experimentation Log

Durable growth brain for the [Open Illustration](https://phil8-li.github.io/open-illustration/) landing page (`index.html` and `compare/index.html`). Library runtime files (`animation/`, `styles/`, `skills/`, `src/`, `dist/`) contain **zero** analytics or telemetry, and `docs/` stays excluded from `package.json#files` and `.github/workflows/pages.yml`.

---

## 1. Funnel Math & Source of Truth

All marketing telemetry is cookieless, respects Do Not Track (`DNT`) and Global Privacy Control (`GPC`), uses zero cookies or browser storage, and runs only on the static landing pages (`index.html` and `compare/index.html`).

| Funnel Stage | Metric | Formula (Numerator / Denominator) | Source of Truth |
| --- | --- | --- | --- |
| Acquisition | Traffic by channel | Pageviews grouped by `source:<val>`, `utm_campaign`, `utm_content` | GoatCounter |
| Intent | 30s visible engagement rate | `engaged:30s / visits` | GoatCounter |
| Intent | Mid-page scroll rate | `scroll:50 / visits` | GoatCounter |
| Intent | Deep scroll rate | `scroll:90 / visits` | GoatCounter |
| Intent | Interactive scene demo rate | `demo:interaction / visits` | GoatCounter |
| Activation (Primary) | Developer install/adopt rate | `(copy:install-commands + copy:clone-commands + download:tarball) / visits` | GoatCounter |
| Activation (Secondary) | Skill/lab exploration rate | `(copy:snippet + click:docs + click:compare + click:github-repo) / visits` | GoatCounter |
| Downstream Proof | GitHub adoption signals | Unique visitors, referring sites, stars, forks, tarball installs | GitHub Traffic & Insights |
| Search Visibility | Organic search performance | Queries, impressions, clicks, CTR, average position | Google Search Console (when connected) |

Tracked custom events in [`site/track.js`](../site/track.js):
- Attribution (once/pageview): `source:<utm_source|ref_host|direct>`, `campaign:<utm_campaign>`
- Primary activation: `copy:install-commands`, `copy:clone-commands`, `download:tarball`, `download:dmg`, `download:zip`
- Secondary exploration: `copy:snippet` (the quick start code and the SVG of a scene), `click:github-repo`, `click:releases`, `click:compare`, `click:docs` (`animation/lab.html`, `setup.md`, `llms.txt`, `llms-full.txt`, `index.md`)
- Intent & engagement (once/pageview): `demo:interaction`, `scroll:50`, `scroll:90`, `engaged:30s`

---

## 2. Standardized UTM Link Matrix

Base landing URL: `https://phil8-li.github.io/open-illustration/`

Conventions:
- `utm_source`: `x`, `linkedin`, `hn`, `reddit`, `ruanyifeng`, `github_readme`, `directory`
- `utm_medium`: `social`, `community`, `newsletter`, `referral`
- `utm_campaign`: `oi-launch-v1` (<= 24 chars; increment per major release or campaign)
- `utm_content`: `<post-id>` or `<hook-variant>` (e.g. `fude-ink-hero`, `zero-dep-motion`, `30-scenes`)

| Channel | Medium | Ready-to-Use URL |
| --- | --- | --- |
| X / Twitter | `social` | `https://phil8-li.github.io/open-illustration/?utm_source=x&utm_medium=social&utm_campaign=oi-launch-v1&utm_content=hook-variant` |
| LinkedIn | `social` | `https://phil8-li.github.io/open-illustration/?utm_source=linkedin&utm_medium=social&utm_campaign=oi-launch-v1&utm_content=hook-variant` |
| Hacker News | `community` | `https://phil8-li.github.io/open-illustration/?utm_source=hn&utm_medium=community&utm_campaign=oi-launch-v1&utm_content=show-hn` |
| Reddit | `community` | `https://phil8-li.github.io/open-illustration/?utm_source=reddit&utm_medium=community&utm_campaign=oi-launch-v1&utm_content=post-id` |
| Ruanyifeng Weekly | `newsletter` | `https://phil8-li.github.io/open-illustration/?utm_source=ruanyifeng&utm_medium=newsletter&utm_campaign=oi-launch-v1&utm_content=issue-id` |
| GitHub README | `referral` | `https://phil8-li.github.io/open-illustration/?utm_source=github_readme&utm_medium=referral&utm_campaign=oi-launch-v1&utm_content=hero-link` |
| OSS Directories | `referral` | `https://phil8-li.github.io/open-illustration/?utm_source=directory&utm_medium=referral&utm_campaign=oi-launch-v1&utm_content=listing-name` |

Note: `window.goatcounter.path` keeps only `utm_source`, `utm_medium`, `utm_campaign`, and `utm_content` in recorded paths. GoatCounter's **"ignore query strings"** setting must remain **OFF** so UTM parameters are preserved.

---

## 3. Hard Judgment Rules

1. **Boldness bar (>= 20% relative lift):** Target at least a `+20%` relative activation lift on the primary conversion metric (`(copy:install-commands + copy:clone-commands + download:tarball) / visits`) or distribution/organic clicks. Skip cosmetic micro-tweaks.
2. **One hypothesis per PR:** Every growth experiment ships in an isolated PR with a clear prediction so wins and regressions stay attributable.
3. **Honest sample-size gate:** Wait at least **7 full days AND >= 100 visits** (or **>= 30 conversion events**) before marking `KEEP` or `REVERT`. Below that threshold, label `EARLY SIGNAL` and focus on objective UX or friction fixes rather than chasing noise.
4. **Zero fabricated numbers:** Never invent metrics, extrapolate tiny samples, or report estimates as observed measurements.
5. **Non-negotiable product firewall:** Never add telemetry to library/engine/renderer runtime code (`animation/`, `styles/`, `skills/`, `src/`, `dist/`), never change `package.json#files` (`["animation","styles","skills","dist"]`), and never break `check.mjs --only static`, `tools/aeo-gen.mjs --check`, `tools/aeo-audit.mjs`, or `npm test`.

---

## 4. Experiment Ledger

| ID | Date | Lane (A:Conversion / B:Dist-AEO) | Channel/UTM | Hypothesis | Predicted Lift | PR URL | Target Metric | Window | Baseline | Result | Delta | Prediction Accuracy | Verdict (KEEP / REVERT / INCONCLUSIVE / EARLY SIGNAL) | Distilled Rule |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| EXP-001 | 2026-12-24 | B:Dist-AEO | All (`source:*`, `campaign:*`) | Add deferred cookieless GoatCounter tracking (`site/track.js`), multi-size `favicon.ico`, and generator-managed `llms-full.txt` to establish funnel baseline and single-file AI crawlability with zero first-view budget regression. | Baseline instrumentation + AI citation readiness | Pending PR | Funnel visibility & AEO audit pass | Phase 1 baseline | N/A (uninstrumented) | PENDING OWNER GOATCOUNTER CODE | N/A | N/A | EARLY SIGNAL (PENDING OWNER GOATCOUNTER CODE) | Baseline instrumentation must stay < 3 KB, load post-`load`, default to no-op when `GOATCOUNTER_SITE_CODE` is empty, and stay excluded from `package.json#files`. |

---

## 5. Proven Rules, Do Not Repeat & Initial ICE-Ranked Experiment Queue

### Proven Rules
- None graduated yet. Rules move here only after passing the `>= 7 days` and `>= 100 visits` (or `>= 30 conversions`) gate with a `KEEP` verdict.

### Do Not Repeat
- Do not add tracking or analytics to `animation/`, `styles/`, `skills/`, `src/`, or `dist/`, and never modify `package.json#files`.
- Do not stage `docs/` or `tools/` in `.github/workflows/pages.yml`.
- Do not run cosmetic micro-tweaks with expected lift under 20%.
- Do not hand-edit generated files (`compare/index.html`, `llms.txt`, `llms-full.txt`, `sitemap.xml`) outside `tools/aeo-gen.mjs`.

### Initial ICE-Ranked Experiment Queue (Top 5 Hypotheses Targeting >= 20% Lift)

Scores use 1-10 for Impact (I), Confidence (C), and Ease (E); `ICE = I * C * E`.

| Rank | Lane | Hypothesis | Target Metric | Predicted Lift | I | C | E | ICE |
| --- | --- | --- | --- | --- | :-: | :-: | :-: | :-: |
| 1 | A:Conversion | Add a 1-click "Copy React / HTML snippet" button inside `#story-inspector` next to SVG/PNG downloads so visitors who inspect and scrub an illustration can paste it straight into their app without scrolling to `#start`. | `(copy:install-commands + copy:snippet) / visits` | +30% to +45% | 9 | 8 | 8 | 576 |
| 2 | A:Conversion | Add an interactive "Paper / Sumi dark mode" polarity toggle directly on the hero bar beside the fude-ink centerpiece so first-time visitors immediately experience zero-recolor `currentColor` dark-mode adaptation before scrolling. | `(demo:interaction + copy:install-commands) / visits` | +25% to +35% | 8 | 8 | 8 | 512 |
| 3 | B:Dist-AEO | Add a copyable "Use with your coding agent" one-line prompt above the 3 skills in `#skills` pointing to `setup.md` and `skills/open-illustration/SKILL.md`, converting AI-assisted builders who land from search or X. | `(copy:snippet + click:docs) / visits` | +25% to +35% | 8 | 7 | 8 | 448 |
| 4 | A:Conversion | Place a compact "Download raw SVG" quick action directly on each gallery card hover toolbar (paired with a subtle tarball install hint) to convert designers looking for immediate asset downloads into repo adopters. | `(copy:install-commands + click:github-repo) / visits` | +20% to +30% | 7 | 7 | 8 | 392 |
| 5 | B:Dist-AEO | Expand `compare/index.html` (via `tools/entity.json`) with a concrete "Empty-state dark mode & bundle size" checklist comparing Open Illustration against unDraw, Lottie, and Rive for high-intent developer search traffic. | `click:compare` & organic CTR -> `copy:install-commands` | +20% to +30% | 7 | 7 | 7 | 343 |

---

## 6. Reusable Cross-Project Growth Playbook, Autonomous Weekly Cycle & Manual Owner Setup Checklist

### Reusable Cross-Project Growth Playbook
1. **Instrument before optimizing:** Measure acquisition (`source:*`, `campaign:*`), intent (`demo:interaction`, `scroll:50`, `engaged:30s`), and activation (`copy:install-commands`, `copy:clone-commands`, `download:tarball`, `copy:snippet`) cleanly before running experiments.
2. **Preserve the zero-bloat, zero-cookie brand promise:** Keep tracking strictly < 3 KB, dynamically imported after `window` `load`, cookieless, DNT/GPC-compliant, and isolated from `package.json#files`.
3. **Pair conversion (Lane A) with distribution/AEO (Lane B):** Conversion fixes compound only when paired with UTM-tracked launches, crisp social cards (`og.jpg`), `favicon.ico`, `compare/`, `setup.md`, and `llms-full.txt`.
4. **Ship one bold bet at a time:** Every PR tests one >= 20% hypothesis and records its honest verdict in the Experiment Ledger.

### Autonomous Weekly Cycle (7-Step Loop)
1. **Read log:** Load `docs/growth-learnings.md` to review active experiments, proven rules, and do-not-repeat constraints.
2. **Pull fresh exports (stop if missing):** Collect weekly GoatCounter exports, GitHub Traffic metrics, and Search Console data. If GoatCounter is not yet configured (`GOATCOUNTER_SITE_CODE === ""`) or exports are unavailable, stop and request owner setup/exports rather than guessing.
3. **Score Prediction Accuracy & update verdicts:** Compare observed deltas against predicted lift for any experiment meeting the `>= 7 days` AND `>= 100 visits` (or `>= 30 conversions`) gate; assign `KEEP`, `REVERT`, `INCONCLUSIVE`, or `EARLY SIGNAL` and promote durable lessons to Proven Rules or Do Not Repeat.
4. **Diagnose #1 funnel leak:** Identify the steepest drop-off across Acquisition -> Intent (`demo:interaction`, `scroll:50`, `engaged:30s`) -> Activation (`copy:install-commands` / `copy:clone-commands` / `download:tarball`) -> GitHub stars/installs.
5. **Rank top 3 ICE hypotheses:** Re-score the backlog against the #1 leak and select the highest-ICE hypothesis targeting `>= 20%` lift.
6. **Execute #1 as a draft PR:** Implement the single hypothesis, run `npm test`, `node check.mjs --only static`, `node tools/aeo-gen.mjs --check`, `node tools/aeo-audit.mjs`, and `node tools/track-smoke.mjs`, and log the PR in the Experiment Ledger.
7. **Output a numbers-first brief:** Report exact weekly funnel metrics, verdict updates, #1 leak diagnosis, and the drafted PR link.

### Manual Owner Setup Checklist
- [ ] **Enable GoatCounter:** Create a GoatCounter site, set `export const GOATCOUNTER_SITE_CODE = "<your-site-code>"` in [`site/track.js`](../site/track.js), and ensure GoatCounter's **"ignore query strings"** setting is turned **OFF** so `?utm_source`, `?utm_medium`, `?utm_campaign`, and `?utm_content` are recorded. Privacy note: first-party `track.js` sets zero cookies, reads/writes zero Web Storage, and stays 100% network-, storage-, listener-, and global-free while `GOATCOUNTER_SITE_CODE === ""`; once enabled, upstream `gc.zgo.at/count.js` sends standard GoatCounter cookieless telemetry (including referrer, screen width, query string, and checks `localStorage.skipgc` for owner opt-out) — strictly marketing-site only, never the product runtime.
- [ ] **Upload GitHub Social Preview:** In GitHub repository `Settings -> General -> Social preview`, upload [`site/assets/og.jpg`](../site/assets/og.jpg) (1200x630).
- [ ] **Connect Google Search Console:** Verify `https://phil8-li.github.io/open-illustration/` with your `google-site-verification` token and submit `https://phil8-li.github.io/open-illustration/sitemap.xml` (generated at [`sitemap.xml`](../sitemap.xml)).
