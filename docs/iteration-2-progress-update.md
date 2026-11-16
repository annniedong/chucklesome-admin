# Crackd Upgrade: Iteration 2 progress update

**Deployed app:** <!-- TODO: https://chucklesome-admin.vercel.app (production build of the commit below) -->

## User persona

Staff and researchers who run Crackd and its humor studies, especially new admins learning the console. They arrive with a task, such as setting up a study or finding out why captions failed, not with a page name in mind. The original problem was a flat sidebar of 16 groups and 45 links, scattered related tools, an Overview with four counts, and no signal of what needed attention, so tools got forgotten or done by hand.

## Feedback from the previous PM review

- The PM found the first version helpful.
- From my own testing of that version, I listed four next changes: make the grouping more intuitive, add more checks, make problems visible without opening the Overview, and tune the thresholds against real data.
<!-- TODO: add any more specific comments your PM gave -->

## What changed in this iteration

1. **Problems are visible on every page.** A floating pill at the bottom-right says "N problems need attention". It opens a short list with a "Fix it" link for each problem. It is hidden when nothing is wrong, and on the Overview, where the full panel is already showing.
2. **The header bell now shows real problems.** It used to show placeholder notifications ("Study #124 requested by User 9") with a permanently pulsing dot. That would have contradicted a real alert, so it now lists the same findings as the pill and the Overview. All three share one data source, so they always agree.
3. **Two new checks.** *Failed caption tasks* (in the last 24 hours) and *Humor flavors in the mix with no steps*, which cannot write captions. There are now five checks.
4. **Thresholds can be tuned without a code change.** The 15-minute stuck-lease limit, the 60-minute stuck-queue limit and the 24-hour failure window now live in a settings table that a superadmin can edit.

## Checked against the original problem

- The pill and bell answer "what needs attention?" from any page, not only the Overview.
- Confusing behavior found and fixed: the fake bell notifications.
- Not changed yet: the grouping of the sidebar. I want to watch real researchers' workflows before reorganizing it again.
- Not yet tuned: the thresholds and the "duplicate image" definition still need a review against real production data.

## Changes planned next

<!-- TODO: tie each one to a comment from the second PM review -->
- Review the thresholds and the duplicate-image definition with real data, using the new settings table.
- Watch researchers do a real task (for example, set up a study) and regroup or reorder tools based on what they look for first.
- Add checks for the problems the PM names.
