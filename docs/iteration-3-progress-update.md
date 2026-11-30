# Crackd Upgrade: Iteration 3 progress update

**Deployed app:** https://chucklesome-admin.vercel.app (production build of commit b61c9fa)

## User persona

Staff and researchers who run Crackd and its humor studies, especially new admins learning the console. They arrive with a task, such as setting up a study or finding out why captions failed, not with a page name in mind. The original problem was a flat sidebar of 45 links, scattered related tools, an Overview with four counts, and no signal of what needed attention, so tools got forgotten or done by hand.

## Feedback from the second PM review

- The dashboard looks good.
- The nightly routine checker should make more sense.
- The console could be more intuitive, and the overall UI could look better.

While reviewing the checker against that comment, I also found that one of its checks, *duplicate images*, flagged normal behavior. Uploads already reuse identical files, and using one image in several studies is intended.

## What changed in this iteration

**"Make the nightly checker make more sense"**

1. **The checker is now a checklist.** The Overview panel, renamed *Data health*, lists all five checks every time. Passing checks show as short green lines ("Every visible study has captions"), so a new admin can see what is being watched, not only what failed.
2. **It says when it ran and when it runs next.** For example: "Nightly check ran today at 2:00 AM · Next nightly check tomorrow at 2:00 AM", in the admin's own time zone. When someone presses *Check now*, it says so instead of claiming the nightly run.
3. **Each problem reads as a sentence and says why it matters.** "3 studies have no captions. Participants who open these studies will see nothing to rate." The technical definition, including thresholds, is under *How this is checked*.
4. **Each fix button names the action** ("Map captions", "Review duplicates", "Add steps") instead of a generic "Fix it". Example records ("Study 41") link straight to their pages.
5. **Problems show their age.** A tag says *New* or *Open for 4 days*, so an admin can tell a fresh problem from one that has been ignored.
6. **Replaced a check that didn't make sense.** *Duplicate images* is gone. The new check, *Repeated captions in a study*, flags the same caption on the same image more than once in one visible study. A participant would rate that joke twice, which skews the results. It ignores case, spacing and trailing punctuation. Its button opens the study with the most repeats, where the existing dedupe review lives.

**"More intuitive, and make the UI look better"**

7. **The Overview greets the admin and reads top to bottom.** It opens with "Welcome back, Alex", using the admin's first name from their profile or Google account. Then come what needs attention, common tasks, key stats, and every tool. The stat cards were fixed at 500px wide in two uneven columns. They now form an even, responsive row, and each shows a real "+37 in the last 7 days" line. The chart is full width and titled for what it actually shows ("Shares by day of the week"), not "Weekly Sharing Summary".
8. **Workflows you can see, then follow.** Right under Data health, *Start a common task* lets an admin pick a task (Add new images, Tune a flavor, Run a study, Triage a problem). It shows the whole route as connected step cards: each page in order, one sentence on what you do there, and what you will have at the end ("A live study with captions that participants can rate").
9. **A step bar that guides you from page to page.** Pressing *Start this task* puts a bar at the top of each page in the task: "Task: Run a study · Step 2 of 4: Generate captions. Have the AI write captions for those images." It shows a progress line with finished steps ticked, *Back* and *Next* buttons, and *Finish task* on the last step. If the admin wanders to an unrelated page, the bar offers a way back to the step they left. Before, the order of a task lived only in the admin's memory.
10. **Customizable analytics.** The fixed stat cards are now an *Analytics* section each admin can arrange.
    - Pick a time range: 7, 30 or 90 days.
    - Every card shows the total, how many were added in that range, and the change from the period before ("+227 in the last 90 days, +1646%").
    - *Customize* lets an admin choose up to 8 of 15 metrics (users, captions, caption votes, study ratings, images, caption jobs, model responses, reports and more), reorder them, and choose which one the trend chart draws (new per day, or per week for 90 days).
    - Choices save in the admin's browser. *Reset to default* brings back the original four cards.
11. **Loading states use placeholders** shaped like the content, instead of a spinner and "Loading…".
12. **A sidebar you can scan.**
    - Long sections are split into small labelled groups. For example, Studies now shows *Set up* (wizard, quick study, image sets, generate captions, caption mappings), *Results* and *Participant questions*, instead of 11 links in no particular order.
    - Labels are shorter where a group heading already gives the context ("Questions" under *Participant questions*) and use sentence case.
    - A red or amber count appears on the section, and on the exact page, that fixes a data-health problem, so problems are visible while navigating.
    - A *Tasks* group near the top starts any common task from any page, or resumes the one in progress.
    - When the sidebar is collapsed to icons, each icon names its section and what it holds on hover.

**Found while demoing: sign-in for new reviewers**

13. **Clearer message when an account isn't an admin.** Before, the screen just said "Access denied. Superadmin privileges required." It now says which email the person signed in with and what to do: pick another Google account, or send the email to an admin for access. Google's account picker now always appears, so someone with several Google accounts can choose the right one.

## Checked against the original problem

- A new admin can now answer "what is being checked, when, and is anything wrong?" from one panel, without knowing the database.
- Every problem leads to a named next step on the right page.
- Confusing behavior removed: a check that flagged normal image reuse, a chart title that implied "this week", and a bare access-denied error.
- How it was checked: 15 unit tests for the checklist logic (ordering, schedule, time zones, problem age, links); the new SQL was run in a local Postgres against test data with exact copies, near-duplicates, hidden studies and empty captions; re-runs keep a problem's start date and clear it once fixed; non-admins and anonymous users are denied; `npm run build` passes; the layout was checked at desktop and phone widths.

## Third PM review

<!-- TODO: date, what you demoed, and the PM's comments in their words -->

## Changes planned next

<!-- TODO: tie each one to a comment from the third PM review. Candidates: -->
- A settings page to change the checker's thresholds (for example "count a job as stuck after __ minutes") without the database.
- Tune the thresholds and the repeated-caption rule against real production data.
- Watch a researcher run a real task and reorder the sidebar and common tasks around what they look for first.
