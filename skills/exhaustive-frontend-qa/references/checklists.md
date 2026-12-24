# QA Checklists

Apply the relevant sections on every page and area. Mark each item exercised, blocked (with reason), or not applicable in the coverage ledger. A checklist item that passes still gets noted once per area type; do not re-note identical passes page after page.

## Every page

- [ ] Page loads with real content, not a blank area, eternal spinner, or raw error text.
- [ ] Title, heading, and breadcrumb/where-am-I cues match the page's purpose.
- [ ] All links go somewhere sensible; no dead links, no links to `#` with no effect, no full-page reload where an in-app transition is expected (note only, unless it loses state).
- [ ] Every button does something visible: action, navigation, dialog, or state change. A button with no observable effect is a finding.
- [ ] Icon-only buttons: discoverable purpose, tooltip or label, accessible name in the inventory.
- [ ] Menus and dropdowns: open, close on selection, close on Escape, close on outside click, stay on screen at both viewports.
- [ ] Tabs: switching works, selected tab is visually clear, state survives reload if URLs encode the tab.
- [ ] Reload mid-interaction, browser back/forward, direct URL re-entry of the current route.
- [ ] Loading, empty, and error states exist and are reachable/plausible. Empty state offers a next action where one is obvious.
- [ ] Console errors, failed requests, broken images on load: logged with route (see issue-filing severity guidance).
- [ ] Text fits: no clipped, overlapping, or overflowing text at desktop or mobile width; full truncated values reachable (expand, tooltip, detail page).

## Navigation and shell

- [ ] Every nav item, sidebar entry, header menu, footer link, and breadcrumb segment visited.
- [ ] Current location is highlighted correctly on every route, including nested routes.
- [ ] Global search (if present): valid query, no match, special characters, empty query, long query; results navigate correctly; recent/empty states.
- [ ] Notifications, help, profile, and settings menus opened and each entry followed.
- [ ] Keyboard: logo/home link, skip-to-content if present, focus order follows visual order.
- [ ] Logged-out behaviour: protected route redirects to login; back button after logout does not resurrect protected content.

## Forms and malformed inputs (see also SKILL.md section 6)

Submit each form with: valid QA-tagged data (then verify the saved value where displayed); empty and whitespace-only; very long text; unicode/emoji; markup-looking text; invalid formats (bad email/URL/number/date); negative, zero, huge numbers; past/future dates; mismatched confirm fields; double-submit; refresh mid-submit; file inputs if present (wrong type, empty, oversized — only harmless files created in `/tmp`). A malformed input that breaks the page, silently loses entered data, is accepted with no error, or shows a raw error message is a finding; clear rejection is a pass, noted once per form.

- [ ] Required fields marked; submitting empty highlights the right fields with clear messages.
- [ ] Error messages stay attached to their fields after correction attempts; already-entered valid data is not wiped by a failed submit.
- [ ] Success feedback: visible confirmation, and the saved value verified where it is displayed next.
- [ ] Cancel/back discards or warns about unsaved changes — whichever the app promises, it does consistently.
- [ ] Long lists of options (selects, comboboxes): searchable if long, scrollable, current value shown on edit.
- [ ] Date/time pickers: keyboard entry, invalid dates, timezone displayed consistently.
- [ ] Uploads if present: type/size rejection messages, progress, cancel, remove, preview.
- [ ] Read-only and disabled states look and behave disabled (cannot be focused/changed to look enabled).

## Settings (see also SKILL.md section 6)

Per settings area: record the current value before changing anything. Change to every other available value; for text/number settings also try the malformed set (empty, whitespace, negative, zero, huge, non-numeric). Save the way the UI expects (explicit button, per-row, or autosave — if the save model is unclear, that is itself a finding). Reload and verify the value persisted; visit the main routes and confirm the setting took effect and broke nothing; then revert to the original value and verify that persisted too. Check per role: a setting visible to a role that should not have it is a finding. If a dodgy value breaks the app: screenshot the broken state, record the exact setting and value, revert if the UI still allows it, and continue.

- [ ] Every settings section visited, including ones reachable only via profile/avatar menus.
- [ ] Each setting changed to every value, saved, reload-verified, effect verified on consuming pages, then reverted.
- [ ] Save model clear: explicit save button, per-row save, or autosave — and the UI says which. Silent non-saving is a finding.
- [ ] Unsaved-changes warning behaviour on navigation away.
- [ ] Malformed values in text/number settings (empty, negative, huge, non-numeric) rejected or handled without breaking the app.
- [ ] Account-level settings checked per role: a setting visible to a role that should not have it is a finding.

## Lists, filters, search, sort, pagination (see also SKILL.md section 6)

Apply each filter alone, then combinations. Active filters must be visible and individually removable; clear-all must reset fully. An impossible combination needs a no-results state with a way out (clear filters, back). Search: no match, special characters, very long string, empty query — and result counts must match what is listed. Sort: every sortable header/option, both directions, indicator matching actual order, stable on ties. Pagination: first/last/next-past-end/previous-before-start, page-size changes if offered, and behaviour after deleting the last item on a page (on test data).

- [ ] Each filter alone and combined; active filters visible and individually removable; clear-all resets fully.
- [ ] Result count shown matches listed items, before and after filtering.
- [ ] No-results state: clear message plus a way out (clear filters, back).
- [ ] Sort: every sortable header/option, both directions, indicator matches actual order.
- [ ] Pagination: first/last/next/previous edges, current page indicator, behaviour when items are added/removed changing page count.
- [ ] Row/card click targets: whole row clickable if it looks clickable; nested buttons inside rows do not also trigger row navigation.
- [ ] Bulk actions if present: select-all semantics, indeterminate state, actions apply to exactly the selected items (test on QA records).

## Dialogs, drawers, popovers, toasts

- [ ] Open from every trigger; close via its own close control, Escape, outside click, and cancel — each where applicable.
- [ ] Focus moves into the dialog on open, is trapped while open, and returns to the trigger on close.
- [ ] Focused element visible at all times; initial focus is sensible (not on a destructive button).
- [ ] Confirm dialogs name the exact record affected. Destructive confirms exercised only on QA records.
- [ ] Dialog content scrolls internally on small screens; dialog fits mobile viewport.
- [ ] Toasts/success messages: appear for the actions users expect, disappear or dismiss, and do not stack forever.
- [ ] Nested dialogs (dialog from dialog) if reachable.

## Detail and edit views

- [ ] Every field shown on detail matches the same record on list and edit views.
- [ ] Edit form prefilled with current values, including dropdown selections.
- [ ] Save, cancel, and delete (on QA record) all behave; after delete, returning to the list does not show the record.
- [ ] Related entities (owner, thread, parent) navigate to the right record.
- [ ] Long content (descriptions, thread bodies): full text reachable, formatting (lists, links, code) renders sanely.

## AI / agent content and threads (if present)

- [ ] New prompt: factual, ambiguous, list/table request, empty, nonsense — each handled without a broken layout.
- [ ] Follow-up in same thread keeps context; new thread starts clean.
- [ ] Ordering, grouping, and labels make duplicates and related replies easy to spot.
- [ ] Long responses: truncated visibly with expansion, or fully readable; no clipped text without recourse.
- [ ] Copy, quote, share, export actions if present work on real output.
- [ ] Regenerate/edit/retry if present preserves thread structure.
- [ ] Errors mid-generation: message shown, partial content not presented as complete, retry possible.
- [ ] Timestamps and authorship on every item; system vs user vs agent items distinguishable at a glance.

## Mobile viewport (in addition to the desktop pass)

- [ ] No horizontal scrolling; no content hidden behind sticky header/footer bars.
- [ ] Navigation collapses into an operable menu; every desktop-reachable route still reachable.
- [ ] Tap targets at least roughly finger-sized and not adjacent-misclick prone.
- [ ] Hover-only affordances (row actions, tooltips) have a touch equivalent.
- [ ] Tables: scroll within the table region or transform; never break the page layout.
- [ ] Dialogs, menus, pickers fit the screen and remain operable with the on-screen keyboard area.
- [ ] Text inputs trigger appropriate keyboard types where the app controls it (email, numeric) — note only.

## Accessibility quick pass

- [ ] Main flow completable keyboard-only per area: tab order sane, focus visible, Escape closes overlays, arrow keys work in menus/radios/sliders.
- [ ] Icon-only controls have accessible names (check inventory output).
- [ ] Form errors associated with fields and announced, not colour-only.
- [ ] Status conveyed by colour alone is also conveyed by text/icon (badges, validation states).
- [ ] 200% zoom: content reflows without loss or overlap.

## Performance quick pass

- [ ] Time-to-usable noted per route; repeated slowness (over ~3s on localhost, twice) recorded with both timings.
- [ ] No visible flicker loops, layout thrash on scroll, or spinners that never resolve.
- [ ] Images: broken-image icons, missing alt causing layout shift, obviously oversized images on mobile (note only).

## Roles and permissions (visible behaviour only)

- [ ] Same route under each role: menus, buttons, and settings differ only where they should.
- [ ] A control shown to a role that errors when used is a finding (with the exact error state screenshotted).
- [ ] Hidden-by-URL check: entering a role-restricted route directly as a lesser role redirects or denies gracefully, never a blank/crash page.
