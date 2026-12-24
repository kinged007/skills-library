---
name: exhaustive-frontend-qa
description: Run an autonomous, exhaustive browser QA sweep of a web app started locally by the agent, using Playwright on desktop and mobile viewports: visit every reachable route, exercise every button, dropdown, filter, setting, dialog, and form with valid and malformed inputs, check data consistency, performance, accessibility, and AI/thread content organisation, screenshot evidence, and file deduped GitHub issues. Use whenever the user asks for full user testing, bug hunting, exploratory QA, clicking everything, testing mobile and web views, finding broken UI or settings, or filing issues from frontend visual testing — even if they do not name this skill. Do not use for code review, root-cause debugging, or fixing bugs.
compatibility: Node.js, Playwright (Chromium) installed in the app under test, and `gh` if GitHub issues are in scope
---

# Exhaustive Frontend QA

Test the app as a person uses it: sign in, visit every reachable page, press every control, change every setting, submit every form, on desktop and mobile. File one GitHub issue per distinct problem with screenshot evidence, then keep going. Do not stop at the first bug on a page.

Black-box only: do not read application source to find or explain bugs, guess root causes, or fix anything. Reading a directory listing, `README`, `package.json` scripts, `Makefile`/`justfile`, or `.env.example` solely to install dependencies, start the server, locate the frontend directory, and create a local test account is allowed.

## Defaults when the user is away

The user cannot answer questions. Do not ask any. Make reasonable choices, record them in the ledger, and prefer continuing with a note over blocking on an unknown. Stop only if the target is not clearly local/sandbox, or the remaining actions would destructively change pre-existing data — log that as blocked and continue with everything else.

## Safety gates

- Run only against a server you start locally (loopback, discovered port). No hosted, preview, staging-public, or production URLs; no external invite/signup links.
- No credentials, tokens, invite URLs, or real ports belong in this skill — discover them locally at run time. Never commit secrets, and keep them (and personal data) out of screenshots, issue bodies, and the report.
- Breaking test data is allowed; breaking pre-existing data is not. Create records prefixed with a run tag (e.g. `QA-<date>-`) and run destructive actions (delete, clear, archive, disconnect) only on records created this run. Cancel destructive confirmations first; confirm only on your own test records. If an action cannot be scoped to a test record, skip it and log it blocked with the reason. List test records created; clean them up at the end where the UI allows, and list what remains.
- Never install global packages, set a per-project browser path, or leave processes running (see Playwright setup, Finish).

## 1. Start the server yourself

Do not assume a server is running or guess a port.

1. Identify the stack from the repo root (`package.json` scripts, `Makefile`/`justfile`, lockfile, `README` setup). Install dependencies with the package manager the lockfile implies, from the directory the repo's setup uses.
2. If an env template exists and no env file does, copy it locally. Fill in no real secrets; note any missing value and continue where the app still runs without it.
3. Start the app with the repo's own dev command, backgrounded via the shell tool with output to `server.log` in the run directory (step 4); record its process ID. Start only backing services the repo's setup defines (e.g. its compose file).
4. Read the server log for the actual local address/port and entry path served (often `/` or `/app` — use what is served). Poll the entry route with a plain HTTP GET until it responds or a short timeout expires. Use that discovered base URL everywhere.
5. Keep the server running for the whole sweep. At the end, terminate its recorded process group and verify nothing is left listening or orphaned.

If the server crashes mid-sweep: note time and last actions, restart once with the same command, verify it responds, continue. A UI action that reproducibly crashes the app is a finding: screenshot the last working state, record exact steps, tail the log for the report (evidence, not root-cause analysis), restart, continue.

## 2. Accounts and roles

- Use only local, seeded, or locally created test accounts. If the app offers in-app registration on the local server, create QA-tagged accounts per role the UI exposes (e.g. admin, regular user, agent/other).
- A documented seeded local account (setup docs/env template) may be used. Do not invent passwords for non-existent accounts or create accounts on external services.
- Record each role tested. Compare the same page per role: controls, menus, settings that appear for roles that should not have them are findings.
- Session checks: log out/in, reload after login, back/forward after logout, logged-out visit to a protected route (must redirect correctly).
- Keep saved browser state (`storageState`) only in the run directory, treat it as a secret, delete it at the end.

## 3. Playwright setup

Playwright is the only browser tool here.

1. Find the frontend directory (the app owning the UI). Install `playwright` there as a devDependency with that project's package manager if absent; run every browser command from that directory. `Cannot find module 'playwright'` means wrong directory.
2. Install Chromium once, shared: `npx playwright install chromium` from the frontend directory. No Firefox/WebKit, no `PLAYWRIGHT_BROWSERS_PATH`, no global install.
3. Every script: shell `timeout 120` (hard cap 300), headless only, `--no-sandbox --disable-dev-shm-usage`, one browser per script closed in the same script. No headed mode, CDP attach, or long-lived browser server.
4. Assert observable state (`page.url()`, visible text, a fetched record, an error). A screenshot alone never proves a flow worked.
5. Artifacts live in one run directory under `/tmp` (e.g. `/tmp/frontend-qa-<timestamp>/`). Review screenshots there before filing; keep them until issues are filed, then follow `references/issue-filing.md`; delete the saved session file at the end.

Scripts outside the project load `playwright` relative to cwd's `package.json` (see `scripts/inventory-sweep.mjs`).

## 4. Run ledger and inventory first

Keep these in the run directory all run — they make it resumable and auditable:

- `coverage.md` — one row per unit of work: area, route, role, viewport, controls exercised, result, issue number, skipped/blocked reason. Update as you go.
- `issues.md` — candidates: title, route, role, viewport, severity, screenshot path, issue URL once filed.
- `server.log` — from step 1.

Then inventory, then explore:

1. Run `scripts/inventory-sweep.mjs` from the frontend directory against the discovered base URL, once per viewport. It visits same-origin links, screenshots each page, and records titles, links, buttons, fields, dialog markers, console/page errors, failed requests, and HTTP ≥400 responses in `inventory.json`. It never clicks or submits.
2. If login is required, the sweep stops at the login page: log in via Playwright, save `storageState` in the run directory, re-run with `--storage-state`. Repeat per role only if role content visibly differs.
3. The ledger is the work queue: every inventory route plus routes reachable only via menus, tabs, dialogs, buttons, pagination, and row clicks (the crawler sees links only). Done = queue empty and every row resolved (exercised, or blocked with a reason).

## 5. Sweep workflow

In order, updating `coverage.md` after each page:

1. Desktop, each role: every route, control, dialog, form.
2. Mobile, each role: repeat in full. Mobile is not a spot check.
3. Cross-cutting: settings persistence, filter combinations, malformed inputs/settings, consistency (step 7), AI content, performance notes.

On every page exercise all links, buttons, menus, dropdowns, tabs, toggles, sliders, checkboxes, radios, search, sort/filter controls, pagination, row/card clicks, icon-only buttons, and anything opening a dialog/drawer/popover. Dialogs: open, cancel, confirm on test data, Escape, outside click, tab through focus. Navigation edges per area: reload, back/forward, direct URL re-entry, refresh mid-edit. Full template: `references/checklists.md` — read it before the sweep and apply the relevant section on every page/area.

Subagents: only if clearly supported; default 2–3, never over 5 in parallel. Give each a disjoint area set and one viewport/role (no colliding test records), the shared run directory/ledger (they append rows/candidates, never file issues), and the same rules (no source reading, test-data-only destruction, one headless browser per script). Coordinator dedupes and files. If limits are unclear, run sequentially.

## 6. Forms, settings, filters — go deep

### Forms and malformed inputs

Submit each form with: valid QA-tagged data (then verify the saved value where displayed); empty and whitespace-only; very long text; unicode/emoji; markup-looking text; invalid formats (bad email/URL/number/date); negative, zero, huge numbers; past/future dates; mismatched confirm fields; double-submit; refresh mid-submit; file inputs if present (wrong type, empty, oversized — only harmless files you create in `/tmp`).

A malformed input that breaks the page, silently loses entered data, is accepted with no error, or shows a raw error message is a finding. Clear rejection with a message is a pass — note once per form.

### Settings

Per settings area: record current value; change to every other available value (plus the malformed set for text/number settings); save as the UI expects — unclear save behaviour (explicit/autosave) is itself a finding; reload and verify persistence; check main routes still work; revert and verify again. If a dodgy value breaks the app: screenshot the broken state, record setting + value, revert if the UI allows, continue.

### Filters, search, sort, pagination

Each filter alone and combined; clear and confirm reset. Impossible combination → no-results state with a way out. Search: no match, special characters, very long, empty; counts match listings. Sort each field both directions; order actually changes and is stable. Pagination: first/last/next-past-end/previous-before-start, page size if offered, behaviour after deleting the last item on a page (test data).

## 7. Consistency, presentation, AI content

Compare the same thing everywhere it appears — differences are candidate issues; prefer one issue per symptom listing all routes over one per route:

- Same picker (person, agent, team, status, category, date, language, currency): labels, ordering, defaults, search behaviour, avatars/initials, empty text. Divergent pickers for the same concept are a classic find.
- Same entity in list/detail/edit/dialog: spelling, dates, numbers, status labels, counts.
- Terminology: one concept, several names — or one name, several concepts.
- Formatting: date/time, number/currency, relative vs absolute time, capitalization, truncation with/without full-value access.
- Default ordering, empty/loading/error states for the same kind of view in different areas.

AI/agent content (threads, feeds, replies, summaries), if present: send a factual question answerable from app content, an ambiguous request, a list/table request, a same-thread follow-up, and an empty/nonsense prompt. Judge delivery and organisation, not just text: threading/grouping, ordering, duplicates, truncation with expansion, labels (what it is, where from, who/when), collapse/expand, in-conversation search, copy/export/share, scannability. Flag wrong-about-visible-data, self-contradicting, or repetitive content; quote it (redacted) as evidence. Unconfigured/provider-failing LLM with correct UI handling = blocked; never sign up externally or hunt for keys. Efficiency gains (better grouping, summaries, ordering, labels) are enhancement findings, filed separately from bugs.

## 8. Performance, mobile, accessibility

Record, don't lab-measure. Full lists: `references/checklists.md` (Mobile, Accessibility, Performance sections).

- Performance: note time-to-usable per page. Flag only repeated slowness (>~3s on localhost, confirmed on a second load; both timings recorded). Cold first-load after start doesn't count.
- Mobile: horizontal scroll, overlap/clipping, hover-only actions, overflowing menus/dialogs, unusable tables, undersized tap targets, sticky bars hiding content.
- Accessibility per page type: keyboard-only main flow, visible focus, dialog focus trap/return, icon-only controls without accessible names (inventory captures these), unlabelled fields, field-unassociated errors, 200% zoom reflow.
- Console errors: log with route; file when visibly harmful or repeated on every load. Failed request leaving blank area/endless spinner/stale data is always an issue. Missing loading/empty/error states likewise.

## 9. Evidence and GitHub issues

Read `references/issue-filing.md` before the first filing. Essentials:

- One issue per distinct symptom (same symptom, many pages = one issue listing all routes). Search existing open/closed issues first; never file per-screenshot duplicates.
- Every issue: numbered steps, expected, actual, route, role, viewport, severity, screenshot showing the problem. Redact secrets/personal data from text and screenshots.
- Verify: reproduce twice, or label intermittent with both attempts. Never file user error or test-data artefacts.
- File fast, move on: no root-cause claims, code references, or fix speculation beyond observable expected behaviour.
- Screenshots: attach only where tooling genuinely supports it, and verify visibility on the filed issue. Current `gh` cannot attach files to issues — reference the filename, keep the file in run artifacts, say so in the report. Never claim an attachment you didn't verify.
- No GitHub remote/`gh`: write bodies to `issues/` drafts in the run directory; never invent a repository. Use only pre-existing labels (`gh label list` first).

## 10. Finish

Done only when: every inventory route visited at desktop + mobile per role; every control exercised or marked blocked with a reason in `coverage.md`; every settings area changed, reload-verified, reverted; every form valid-submitted plus malformed set; every candidate filed, drafted, or marked not-a-bug with reason.

Then: clean up test records where the UI allows (list leftovers); revert unreverted settings per account; stop the step-1 server process group, verify nothing orphaned; delete saved session; remove bulky `/tmp` intermediates once issues are filed (keep report/ledger paths noted). Write the final report (chat + `report.md` in the run directory): base URL used, roles/viewports tested; coverage summary and blocked/skipped list with reasons; issues filed (number, title, severity, URL, by severity); unfiled drafts and why; intermittents; test data left, settings not reverted, assumptions made; server stopped, artifacts location.

## Bundled resources

- `scripts/inventory-sweep.mjs` — deterministic first pass: same-origin crawl, per-page screenshot, control inventory, console/page/network error capture, JSON + summary. Inventory only; never clicks/submits.
- `references/checklists.md` — per-page/area checklists. Read before the sweep; apply the relevant section on every page and area.
- `references/issue-filing.md` — issue template, severities, dedupe, `gh` commands, screenshot fallback. Read before filing the first issue.
