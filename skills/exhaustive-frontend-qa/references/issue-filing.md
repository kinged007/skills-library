# Filing GitHub Issues From QA Sweeps

File fast, verify honestly, and keep moving. This reference defines the issue format, severity, dedupe, and the screenshot attachment procedure and its fallback.

## Before filing anything

1. Confirm the repository: run `gh repo view --json nameWithOwner` from the repo the app belongs to. If `gh` is missing, unauthenticated, or there is no GitHub remote, do not invent a target: write each issue body to `issues/<slug>.md` in the run directory and list them in the report as drafts.
2. Check existing labels with `gh label list`. Use only labels that exist. If the repo has no useful labels, file without labels rather than creating labels.
3. Dedupe. Search before creating, open and closed:

   ```bash
   gh search issues --repo OWNER/REPO "KEYWORDS" --state all --limit 20
   gh issue list --repo OWNER/REPO --search "KEYWORDS" --state all --limit 20
   ```

   Use several keyword sets: the control name, the route, and the symptom. If an existing issue describes the same observable problem, skip filing and record the issue number in `coverage.md`. If it is close but not the same, file separately and reference the other issue.

## One issue per distinct problem

- Distinct means distinct observable symptom. The same symptom on five pages is one issue listing all five routes, with the clearest screenshot attached and the others named by route/viewport.
- Two different symptoms on one page are two issues.
- Do not file: user error, test-data artefacts, one-off network blips that do not reproduce, or pure taste preferences with no usability effect. Efficiency enhancements are filed separately and labelled as enhancements in the title (see template).

## Verify before filing

- Reproduce the problem a second time. If it only happens once, mark the issue intermittent, describe both attempts, and keep the screenshot if you got one.
- Confirm the screenshot actually shows the problem at the stated route, role, and viewport. Retake it if it does not.
- Redact: tokens, passwords, email addresses, invite links, and personal data must not be visible in screenshots or quoted in the body. Crop or retake rather than annotate over secrets.

## Issue title

Format: `[bug][mobile] Short observable symptom on ScreenName`

- Category: `bug`, or `enhancement` for efficiency/usability improvements with no broken behaviour.
- Viewport tag when viewport-specific: `[mobile]`, `[desktop]`. Omit when it happens on both.
- Name the symptom and place, not a guessed cause. Good: `[bug][mobile] Settings dropdown overflows off-screen on Small Settings page`. Bad: `CSS bug in settings component`.

## Issue body template

Write the body to a file and pass it with `--body-file`:

```markdown
## Summary
One or two sentences: what happens, where, for whom.

## Steps to reproduce
1. Sign in as <role>. Open <viewport>. Go to <route>.
2. <Action exactly as performed, including the value entered.>
3. <Next action.>

## Expected result
What a user should see happen.

## Actual result
What actually happened, including any error text verbatim (redacted).

## Evidence
- Route: <path as shown in the address bar>
- Role: <role used> · Viewport: <desktop/mobile, size>
- Screenshot: <attached below / file name if attachment was not possible>
- Reproduced: <twice consistently / once only — intermittent>

## Scope observed
Other routes or roles where the same symptom was seen, or "checked desktop and mobile; mobile only".
```

## Severity

Put the severity word at the start of the Summary line, e.g. `Severity: major.`

- `blocker` — core flow cannot be completed, data lost silently, app/page crashes or becomes unusable, or a setting breaks the app until reverted.
- `major` — a main flow is blocked for one role/viewport, wrong or inconsistent data is presented as correct, a control does nothing, or an AI/thread view misleads the reader.
- `minor` — works but is confusing, inconsistent, slow (with timings), or a secondary control/state is broken.
- `cosmetic` — visual defect with no usability effect (misalignment, truncation with full value still reachable, spacing).
- `enhancement` — nothing is broken; the change would clearly make users faster or reduce scanning effort. Say what effort it removes.

When unsure between two levels, pick the lower one and say why in the Summary.

## Creating the issue

```bash
gh issue create --repo OWNER/REPO \
  --title "[bug][mobile] ..." \
  --body-file /tmp/frontend-qa-<timestamp>/issues/<slug>.md
```

Add `--label` only with labels confirmed in step 2 above.

## Screenshot attachment — procedure and fallback

`gh issue create` has no file-attachment flag in current versions, and the GitHub API does not offer a general issue-attachment upload for CLI use. Follow this procedure exactly:

1. Check the installed version's capabilities first: `gh issue create --help`. If a future version gains attachment support, use it.
2. Create the issue without the attachment. Keep the screenshot file in the run directory under a descriptive name (route, viewport, symptom) and reference that filename in the Evidence section before creating, or in an immediate follow-up comment (`gh issue comment NUMBER --repo OWNER/REPO --body "..."`).
3. After creation, verify ground truth: `gh issue view NUMBER --repo OWNER/REPO --json url,title` and, where the tooling allows, confirm whether the screenshot is actually visible on the issue.
4. If the screenshot is not attached, the issue body must say so plainly (`Screenshot: not attached — file <name> held in QA run artifacts, available on request`) and the final report must list every such issue with its screenshot path. Never write "screenshot attached" unless you verified it on the issue page.
5. If the environment provides another real upload path (for example a GitHub web upload already authenticated, or a repo-documented artifact store), use it, then verify visibility as in step 3 before claiming success.

Keep the run directory and its screenshots until every issue is filed and verified. Only then apply the cleanup in SKILL.md section 10, and record in the report which physical paths held any unattached screenshots before removal — if unattached screenshots are the only evidence for an issue, do not delete them; list their paths in the report instead.

## After filing

- Record the issue number and URL in `issues.md` and the coverage row.
- Continue the sweep immediately. Do not investigate causes, reply to comments, or start fix discussions — this skill files issues only.
