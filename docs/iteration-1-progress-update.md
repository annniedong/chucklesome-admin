# Crackd Upgrade: Iteration 1 progress update

**Deployed app:** <!-- TODO: paste your Vercel URL (must be the deployment that includes this change) -->

## User persona

**Staff and researchers who run Crackd and its humor studies, especially new admins learning the console.**
They are capable people who use the console in bursts. Each admin session starts with a task ("set up a study", "see why captions failed"), not with a page name. The original problem: the sidebar was a flat list of 16 groups and 45 links mixing content, AI configuration, studies, monitoring, moderation and access control; related tools were scattered; the Overview showed four counts and nothing about what needed attention; and with a console this large, admins forget tools exist and do tasks by hand.

## What the first version does

1. **Task-based navigation from one config.** The sidebar is now six sections (Content, AI & Humor, Studies, Monitoring, People & Access, Tools) generated from `src/config/admin-nav.ts`, with clearer labels (for example "API Clients", "Allowed Emails"). The same config drives the ⌘K search and the Overview, so a tool added once appears everywhere. The two image pages that nothing linked to are now views: **Common-use Images** (`/images/common-use`) and **User Uploads** (`/images/user-uploaded`).
2. **Overview as a launchpad.** Under the stats, every section is a card listing each tool with a one-line description, plus common workflows as ordered steps (for example Run a study: Image set → Generate captions → Check mappings → Study wizard).
3. **Data-health checks and a "Needs attention" panel.** A `pg_cron` job runs nightly (07:00 UTC) and records three checks: stuck caption jobs, duplicate images, and visible studies with no caption mappings. The panel at the top of the Overview lists each problem with its count, example IDs and a **Fix it** link to the page that resolves it, and a **Check now** button re-runs the checks. The panel shows "all checks passed" when clear and a clear message if the migration is missing.

How it was checked: unit tests confirm every previously linked page is still in the nav, each is listed once, and every workflow step is a real page; the health-check SQL was run in a local Postgres against test data (correct counts, idempotent re-runs, non-admins and anonymous users denied); `npm run build` passes.

## First Product Manager review

**Date / format:** <!-- TODO -->

**Usefulness:** <!-- TODO: PM's words -->

**Clarity:** <!-- TODO -->

**Behavior:** <!-- TODO -->

## Changes planned next

<!-- TODO: each change should name the PM comment that motivated it. Ideas to react to once you have feedback:
- more health checks (pick the ones the PM says matter)
- a count badge on the sidebar's Monitoring section
- recently used pages on the launchpad
-->
