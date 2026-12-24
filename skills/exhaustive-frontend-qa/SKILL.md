---
name: exhaustive-frontend-qa
description: Run an autonomous, exhaustive browser QA sweep of a web app started locally by the agent, using Playwright on desktop and mobile viewports: visit every reachable route, exercise every button, dropdown, filter, setting, dialog, and form with valid and malformed inputs, check data consistency, performance, accessibility, and AI/thread content organisation, screenshot evidence, and file deduped GitHub issues. Use whenever the user asks for full user testing, bug hunting, exploratory QA, clicking everything, testing mobile and web views, finding broken UI or settings, or filing issues from frontend visual testing — even if they do not name this skill. Do not use for code review, root-cause debugging, or fixing bugs.
compatibility: Node.js, Playwright (Chromium) installed in the app under test, and `gh` if GitHub issues are in scope
---

# Exhaustive Frontend QA

Test the app the way a person uses it: sign in, visit every reachable page, press every control, change every setting, submit every form, on desktop and mobile viewports. File one GitHub issue per distinct problem with screenshot evidence, then keep going.

This is visual, black-box testing only:

- Do not read application source code to find bugs, explain bugs, or guess root causes. Do not fix bugs.
- Reading a directory listing, `README`, `package.json` scripts, `Makefile`/`justfile` targets, or `.env.example` only to install dependencies, start the server, locate the frontend directory, and create a local test account is allowed. Nothing else needs source reading.
- Do not stop at the first bug on a page. Record evidence, file or log the issue, and continue the sweep.

## Defaults when the user is away

The user cannot answer questions during the run. Do not ask questions.

- Make reasonable choices and record the choice in the run ledger.
- Prefer continuing with a note over blocking on an unknown.
- Stop only if the target is not clearly local or sandbox, or the only remaining actions would destructively change pre-existing data. Log that as blocked and continue with everything else.

## Safety gates

- Run only against a server the agent starts locally (loopback address, discovered port). No hosted, preview, staging-public, or production URLs. No external invite links, signup links, or third-party sites.
- No credentials, tokens, invite URLs, or real ports are part of this skill. Discover them locally at run time. Never commit secrets, and never put secrets, tokens, or personal data in screenshots, issue bodies, or the final report.
- Breaking test data is allowed. Breaking pre-existing data is not:
  - Create records prefixed with a run tag such as `QA-<date>-` and exercise destructive actions (delete, clear, archive, disconnect) only on records created in this run.
  - Cancel destructive confirmations first. Confirm only when the target is your own test record.
  - If a destructive action cannot be scoped to a test record, skip it and log it as blocked with the reason.
  - Keep a list of test records created. Clean them up at the end where the UI allows it, and list whatever remains in the report.
- Never install global packages, never set a per-project browser path, and never leave processes running. See "Playwright setup".

## 1. Start the server yourself

Do not assume a server is already running and do not assume a port.

1. Identify the stack from the repo root: `package.json` scripts, `Makefile`/`justfile`, lockfile, `README` setup steps.
2. Install dependencies with the package manager the lockfile implies, from the repo root (or the directory the repo's own setup uses).
3. If the repo ships an env template (`.env.example` or similar) and no env file exists, copy it locally. Fill nothing with real secrets. If a required value is missing, note it and continue where the app still runs without it.
4. Start the app with the repo's own dev command. Run it so the agent can keep working: background it from the shell tool with output redirected to a log file inside the run directory (step 3), and record its process ID.
5. Read the server log to learn the actual local address and port it bound to. Use that discovered base URL everywhere. Poll the entry route with a plain HTTP GET until it responds or a short timeout expires. Record the entry path the server actually serves (often `/` or `/app` — use what is served, do not guess).
6. If the app needs backing services, start only what the repo's setup defines (for example its compose file or dev script).
7. Keep the server running for the whole sweep. At the end, terminate the recorded process group and verify nothing is left listening or orphaned.

If the server crashes during the sweep: note the time and the last actions, restart it once with the same command, verify it responds, and continue. If a UI action reproducibly crashes the app, that is a finding: screenshot the last working state, record the exact steps, tail the log for the report (log lines are evidence, not root-cause analysis), and continue after restart.

## 2. Accounts and roles

- Use only local, seeded, or locally created test accounts. If the app offers in-app registration on the local server, create QA-tagged accounts per role the UI exposes (for example admin, regular user, and any agent/other role).
- If the repo documents a seeded local account in its setup docs or env template, use it. Do not invent passwords for accounts that do not exist, and do not create accounts on external services.
- Record each role tested. Exercise role differences explicitly: the same page as each role, and whether controls, menus, and settings appear for roles that should not have them.
- Session checks: log out and back in, reload after login, use browser back/forward after logout, and check whether a logged-out visit to a protected route redirects correctly.
- Keep any saved browser session (`storageState`) only inside the run directory, treat it as a secret, and delete it at the end of the run.

## 3. Playwright setup

Playwright is the only browser tool for this skill.

1. Find the frontend directory (the app that owns the UI — the one whose `package.json` the dev command uses). Install `playwright` there as a devDependency with that project's package manager if it is not already present, and run every browser command from that directory. `Cannot find module 'playwright'` means the command ran from the wrong directory.
2. Install the browser binary once, shared across projects:
   `npx playwright install chromium` from the frontend directory. Do not install Firefox/WebKit, do not set `PLAYWRIGHT_BROWSERS_PATH`, and do not install Playwright globally.
3. Every browser script: `timeout 120` on the shell command (hard cap 300), headless only, `--no-sandbox --disable-dev-shm-usage`, one browser launched per script and closed in the same script. No headed mode, no CDP attach, no long-lived browser server.
4. Assert observable state (`page.url()`, visible text, a fetched record, an error message). A screenshot alone never proves a flow worked.
5. All artifacts go in one run directory under `/tmp`, for example `/tmp/frontend-qa-<timestamp>/`. Review screenshots there before filing. Remove the saved session file at the end; keep screenshots until issues are filed, then follow `references/issue-filing.md`.

For resolving `playwright` from a script that lives elsewhere, load it relative to the current working directory's `package.json` (see `scripts/inventory-sweep.mjs`). Run browser scripts from the frontend directory.

## 4. Build the run ledger before clicking at random

Create the run directory and keep these files in it for the whole run. They make the run resumable and auditable:

- `coverage.md` — one row per unit of work: area, route, role, viewport, controls exercised, result, issue number if filed, skipped/blocked reason. Update it as you go, not at the end.
- `issues.md` — working log of candidate issues: title, route, role, viewport, severity, screenshot path, GitHub issue URL once filed.
- `server.log` — server output from step 1.

Inventory first, then explore:

1. Run `scripts/inventory-sweep.mjs` from the frontend directory with the discovered local base URL as the seed, once per viewport (desktop, mobile). It visits same-origin links only, screenshots each page, and records titles, links, buttons, form fields, dialogs markers, console errors, page errors, failed requests, and HTTP 4xx/5xx responses into `inventory.json`. It does not click buttons or submit forms.
2. If the app requires login, the sweep records the login page and stops there. Log in with a Playwright script, save `storageState` into the run directory, and re-run the sweep with `--storage-state`. Repeat per role only if role content differs visibly.
3. From the inventory, list every route to visit. Add routes reachable only through menus, tabs, dialogs, buttons, pagination, and row clicks — the crawler only sees links. The coverage ledger is the work queue: empty queue plus every row resolved (exercised, or blocked with a reason) is the definition of done.

## 5. Sweep workflow

Sweep in this order, updating `coverage.md` after each page:

1. Desktop viewport at each role: every route, every control, every dialog, every form.
2. Mobile viewport at each role: repeat the full sweep. Mobile is not a spot check.
3. Cross-cutting passes: settings persistence, filter combinations, malformed inputs, malformed settings, consistency comparisons, AI content (step 7), performance observations.

On every page, exercise at minimum: all links, buttons, menus, dropdowns, tabs, toggles, sliders, checkboxes, radio groups, search boxes, sort and filter controls, pagination, row/card clicks, icon-only buttons, and anything that opens a dialog, drawer, or popover. For dialogs: open, cancel, confirm on test data, press Escape, click outside, tab through focus. Full checklist: `references/checklists.md`. Read it before the sweep and use it as the page template.

Navigation edges on every area: reload the page, browser back/forward, re-enter the current route directly by URL, and refresh while an edit is in progress.

### Parallel subagents

Use subagents only when the environment clearly supports them. Default to 2–3; never more than 5 in parallel. Give each subagent:

- A disjoint set of areas/routes and one viewport or role, so subagents do not collide on the same test records.
- The shared run directory and ledger paths. Subagents append their rows and candidate issues; they do not file GitHub issues.
- The same rules: no source reading, test-data-only destruction, one headless browser per script.

The coordinator owns deduping candidates into issues and filing them. If resource limits are unclear, run sequentially instead.

## 6. Forms, settings, and filters — go deep

### Forms and malformed inputs

For every form, submit each of these and observe the result:

- Valid data (your QA-tagged record), then verify the saved value where it is displayed.
- Empty submit; whitespace-only fields.
- Very long text; unicode and emoji; text that looks like markup.
- Invalid formats where the app expects format: bad email, URL, number, date.
- Boundary numbers: negative, zero, extremely large. Past and future dates where a date is expected.
- Mismatched double-entry fields (password/confirm, email/confirm).
- Double-submit: click submit twice quickly. Refresh mid-submit.
- File inputs if present: wrong file type, empty file, oversized file — only with harmless local test files you create in `/tmp`.

A malformed input that breaks the page, loses entered data silently, accepts an obvious invalid value with no error, or shows a raw error message is a finding. Invalid input that is rejected with a clear message is a pass — note it once per form.

### Settings

For every setting, in every settings area:

1. Record the current value.
2. Change it to each other available value. For text/number settings, also try the malformed inputs above.
3. Save the way the UI expects. Note whether save is explicit, automatic, or unclear — unclear save behaviour is itself a finding.
4. Reload the page and verify the value persisted. Visit the main routes (home/list/detail) and check the setting took effect and broke nothing.
5. Revert to the original value and verify that persisted too.

If a dodgy setting value breaks the app or a page, screenshot the broken state, record the exact setting and value, revert if the UI still lets you, and continue.

### Filters, search, sort, pagination

- Apply each filter alone, then combinations. Clear filters and confirm the list resets.
- Check the no-results state for an impossible combination: message, empty illustration/text, and a way back.
- Search: no match, special characters, very long string, empty search. Confirm result counts match what is listed.
- Sort ascending and descending on each sortable column/field; check the order actually changes and is stable.
- Pagination: first, last, next past the end, previous before the start, page size changes if offered, and behaviour after deleting the last item on a page (on test data).

## 7. Consistency, presentation, and AI content

Inconsistent presentation wastes user time, so compare the same thing everywhere it appears:

- The same picker (person, agent, team, status, category, date, language, currency) on different pages: labels, ordering, defaults, search behaviour, avatars/initials, empty text. Any difference is a candidate issue; prefer one issue listing every affected route over one issue per route.
- The same entity (a record, a person, a thread) shown in list, detail, edit, and dialog views: name spelling, dates, numbers, status labels, counts.
- Terminology: the same concept called by different names in different places, or the same name used for different concepts.
- Formatting: date/time formats, number and currency formats, relative times ("3h ago") versus absolute times, capitalization, truncation with and without a way to see the full value.
- Ordering defaults, empty states, loading states, and error messages for the same kind of list or form in different areas.

If the app has AI or agent-generated content (threads, feeds, replies, summaries):

- Send a few representative prompts from the UI: a factual question answerable from app content, an ambiguous request, a request for a list or table, a follow-up in the same thread, and an empty or nonsense prompt.
- Judge delivery and organisation, not just text quality: grouping into threads, ordering (newest/oldest), duplicate or near-duplicate replies, truncation, labels showing what an item is and where it came from, collapse/expand for long content, search-within-conversation, copy/export/share affordances, and whether a busy user can scan the result quickly.
- Flag content that is wrong about visible app data, contradicts itself within a thread, repeats itself, or is presented in a way that forces rereading. Quote the offending text (redacted) in the evidence.
- If the LLM is not configured locally, or fails provider-side with the UI handling it correctly, log it as blocked. Do not sign up for external services or hunt for keys.
- Efficiency improvements that clearly reduce scanning effort (better grouping, summaries, ordering, labels) are valid findings. File them as enhancements, clearly labelled as such, and keep them separate from bugs.

## 8. Performance, mobile, and accessibility observations

Record, do not measure like a lab:

- Note the approximate time each page takes to become usable on the local server. Flag a page only if it is repeatedly slow (over roughly 3 seconds to usable on localhost, confirmed on a second load) — record both timings. Cold first-load after server start does not count.
- Mobile pass: horizontal scroll, overlapping or clipped elements, text truncated without access to the full value, hover-only actions, dropdowns or dialogs that overflow the screen, tables that become unusable, tap targets that are too small or too close together, sticky bars covering content, keyboard covering inputs if the emulator shows it.
- Accessibility pass per page type: keyboard-only completion of the main flow (Tab/Shift+Tab, Enter, Space, arrows, Escape), visible focus, dialogs that trap and return focus, icon-only buttons with no accessible name (the inventory captures these), form fields with no visible or programmatic label, error messages not associated with their field, 200% zoom reflow.
- Console errors on page load: log them with the route. File an issue when there is a visible effect, or when the same error repeats on every load of a page. A failed request that leaves a blank area, endless spinner, or stale data is always an issue.
- Loading, empty, and error states: every list and detail view should have all three handled. A blank page, eternal spinner, or raw error text is a finding.

## 9. Evidence and GitHub issues

Read `references/issue-filing.md` before filing the first issue. The rules that matter most:

- One issue per distinct problem. Group the same symptom across pages into one issue listing all routes. Do not file per-screenshot duplicates. Search existing issues first, including closed ones.
- Every issue: numbered reproduction steps, expected result, actual result, route, role, viewport, severity, and a screenshot showing the problem. Redact tokens, emails, and personal data from screenshots and text.
- Verify before filing: reproduce twice, or label the issue intermittent with both attempts described. Do not file user error or test-data artefacts as bugs.
- File quickly and move on. No root-cause claims, no code references, no fix suggestions beyond the observable expected behaviour.
- Attach the screenshot where the available tooling genuinely supports it and verify it is visible on the filed issue. Where the installed `gh` cannot attach files to an issue, reference the screenshot filename in the issue body, keep the file in the run artifacts, and say so in the final report. Never claim an attachment that is not on the issue.
- If there is no GitHub remote or `gh` is unavailable, write the same issue bodies to `issues/` drafts in the run directory and list them in the report. Do not invent a repository.
- Use only labels that already exist in the repository. Check with `gh label list` before using any label.

## 10. Finish

The sweep is done when all of these are true:

- Every inventory route has been visited at desktop and mobile viewports, once per available role.
- Every control found in the inventory and during exploration has been exercised, or marked blocked with a reason in `coverage.md`.
- Every settings area has been changed, reload-verified, and reverted.
- Every form has had a valid submit and the malformed-input set.
- Every candidate issue is either filed, a written draft, or explicitly marked not-a-bug with the reason.

Then:

1. Clean up test records created during the run where the UI allows it. List anything left behind.
2. Revert any setting not already reverted, per account used.
3. Stop the server process group from step 1 and verify nothing is orphaned. Delete the saved session file. Remove bulky intermediate artifacts from `/tmp` once issues are filed, keeping the report and coverage ledger paths recorded in the final message.
4. Write the final report (in chat, and as `report.md` in the run directory):

   - Local base URL actually used, roles tested, viewports tested.
   - Coverage summary: routes visited, controls exercised, forms/settings/filters covered, and the blocked/skipped list with reasons.
   - Issues filed: number, title, severity, URL — grouped by severity.
   - Drafts not filed and why. Intermittent observations.
   - Test data left behind, settings not reverted, assumptions made while the user was away.
   - Server stopped, artifacts location.

## Bundled resources

- `scripts/inventory-sweep.mjs` — deterministic first pass: same-origin crawl, per-page screenshot, control inventory, console/page/network error capture, JSON + summary output. Inventory only; it never clicks or submits.
- `references/checklists.md` — per-page and per-area checklists. Read before the sweep; apply the relevant section on every page and area.
- `references/issue-filing.md` — issue template, severity definitions, `gh` commands, dedupe procedure, screenshot attachment limits and fallback. Read before filing the first issue.
