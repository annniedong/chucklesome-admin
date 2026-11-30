-- Iteration 3 of the data-health checks: make the nightly checker easier to follow.
--   * Every check keeps a row, written as a plain sentence for either state
--     ("3 studies have no captions" / "Every visible study has captions"), so the
--     Overview can show all checks as a checklist, not only the failures.
--   * Each row says why the problem matters, names its fix ("Map captions"), and
--     links its example records.
--   * first_seen_at records when a problem started, so the panel can say "New today"
--     or "Open for 4 days". run_source says whether the last run was the nightly job
--     or someone pressing "Check now".
--   * duplicate_images is replaced by repeated_study_captions. Uploads already reuse
--     identical files, and reusing an image is intended. The real problem is the same
--     caption on the same image twice in one study: participants rate it twice.
-- Requires 20261110000000_data_health_checks.sql and 20261116000000_data_health_more_checks.sql.

ALTER TABLE public.data_health_findings
  ADD COLUMN IF NOT EXISTS why_it_matters text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS fix_label text NOT NULL DEFAULT 'Fix it',
  ADD COLUMN IF NOT EXISTS sample_path text,
  ADD COLUMN IF NOT EXISTS sample_label text,
  ADD COLUMN IF NOT EXISTS first_seen_at timestamptz,
  ADD COLUMN IF NOT EXISTS run_source text NOT NULL DEFAULT 'nightly';

ALTER TABLE public.data_health_findings DROP CONSTRAINT IF EXISTS data_health_findings_run_source_check;
ALTER TABLE public.data_health_findings
  ADD CONSTRAINT data_health_findings_run_source_check CHECK (run_source IN ('nightly', 'manual'));

DELETE FROM public.data_health_findings WHERE check_key = 'duplicate_images';

-- "1 study" / "3 studies".
CREATE OR REPLACE FUNCTION public._data_health_count(p_n integer, p_one text, p_many text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT p_n::text || ' ' || CASE WHEN p_n = 1 THEN p_one ELSE p_many END;
$$;
REVOKE ALL ON FUNCTION public._data_health_count(integer, text, text) FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public._data_health_record(text, text, text, text, integer, text[], text);

-- Writes one finding. Internal: only run_data_health_checks() calls it.
CREATE OR REPLACE FUNCTION public._data_health_record(
  p_key text, p_count integer, p_problem_title text, p_pass_title text,
  p_detail text, p_why text, p_severity text,
  p_samples text[], p_sample_path text, p_sample_label text,
  p_fix_path text, p_fix_label text, p_source text
) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.data_health_findings AS f
    (check_key, title, detail, why_it_matters, severity, affected_count, sample_ids,
     sample_path, sample_label, fix_path, fix_label, first_seen_at, run_source, checked_at)
  VALUES (
    p_key,
    CASE WHEN p_count > 0 THEN p_problem_title ELSE p_pass_title END,
    p_detail, p_why, p_severity, p_count, coalesce(p_samples, '{}'),
    p_sample_path, p_sample_label, p_fix_path, p_fix_label,
    CASE WHEN p_count > 0 THEN now() END,
    p_source, now())
  ON CONFLICT (check_key) DO UPDATE SET
    title = excluded.title, detail = excluded.detail, why_it_matters = excluded.why_it_matters,
    severity = excluded.severity, affected_count = excluded.affected_count,
    sample_ids = excluded.sample_ids, sample_path = excluded.sample_path,
    sample_label = excluded.sample_label, fix_path = excluded.fix_path,
    fix_label = excluded.fix_label, run_source = excluded.run_source,
    checked_at = excluded.checked_at,
    -- A problem keeps its start time until a run finds it fixed.
    first_seen_at = CASE
      WHEN excluded.affected_count = 0 THEN NULL
      WHEN f.affected_count > 0 THEN coalesce(f.first_seen_at, f.checked_at)
      ELSE excluded.checked_at
    END;
$$;
REVOKE ALL ON FUNCTION public._data_health_record(text, integer, text, text, text, text, text, text[], text, text, text, text, text)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.run_data_health_checks()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_count integer;
  v_samples text[];
  v_first text;
  v_lease integer;
  v_queue integer;
  v_failed integer;
  -- pg_cron and the SQL editor run with no JWT; a signed-in admin pressed "Check now".
  v_source text := CASE WHEN auth.uid() IS NULL THEN 'nightly' ELSE 'manual' END;
BEGIN
  IF auth.uid() IS NOT NULL AND (
    coalesce(auth.jwt()->>'is_anonymous', 'false') <> 'false'
    OR public.is_superadmin(auth.uid()) IS NOT TRUE
  ) THEN
    RAISE EXCEPTION 'Superadmin access required' USING ERRCODE = '42501';
  END IF;

  SELECT coalesce(max(int_value) FILTER (WHERE setting_key = 'stuck_lease_minutes'), 15),
         coalesce(max(int_value) FILTER (WHERE setting_key = 'stuck_queue_minutes'), 60),
         coalesce(max(int_value) FILTER (WHERE setting_key = 'failed_task_hours'), 24)
    INTO v_lease, v_queue, v_failed
    FROM public.data_health_settings;

  -- 1. Caption tasks that stopped making progress.
  SELECT count(*), coalesce((array_agg(DISTINCT job_id::text))[1:5], '{}')
    INTO v_count, v_samples
    FROM public.caption_generation_tasks
   WHERE (status = 'running' AND lease_expires_at < now() - make_interval(mins => v_lease))
      OR (status = 'queued' AND available_at < now() - make_interval(mins => v_queue));
  PERFORM public._data_health_record(
    p_key => 'stuck_caption_jobs', p_count => v_count,
    p_problem_title => public._data_health_count(v_count, 'caption task is stuck', 'caption tasks are stuck'),
    p_pass_title => 'Caption jobs are running normally',
    p_detail => format('Counts tasks whose worker stopped responding over %s minutes ago, or that have waited in the queue for over %s minutes.', v_lease, v_queue),
    p_why => 'Images in these jobs are waiting for captions that will not arrive on their own.',
    p_severity => 'critical', p_samples => v_samples,
    p_sample_path => '/caption-job/{id}', p_sample_label => 'Job',
    p_fix_path => '/caption-jobs', p_fix_label => 'Open caption jobs', p_source => v_source);

  -- 2. Caption tasks that failed recently.
  SELECT count(*), coalesce((array_agg(DISTINCT job_id::text))[1:5], '{}')
    INTO v_count, v_samples
    FROM public.caption_generation_tasks
   WHERE status = 'failed' AND updated_at > now() - make_interval(hours => v_failed);
  PERFORM public._data_health_record(
    p_key => 'failed_caption_tasks', p_count => v_count,
    p_problem_title => public._data_health_count(v_count, 'caption task', 'caption tasks') || format(' failed in the last %s hours', v_failed),
    p_pass_title => format('No caption tasks failed in the last %s hours', v_failed),
    p_detail => format('Counts caption tasks marked failed in the last %s hours.', v_failed),
    p_why => 'Some images did not get captions. Each job page shows the error, so you can fix it and retry.',
    p_severity => 'critical', p_samples => v_samples,
    p_sample_path => '/caption-job/{id}', p_sample_label => 'Job',
    p_fix_path => '/caption-jobs', p_fix_label => 'See failed jobs', p_source => v_source);

  -- 3. The same caption on the same image more than once in a study. Counts the extras.
  --    Case, repeated spaces and trailing punctuation are ignored; near-duplicates are
  --    left to the study page's dedupe review.
  WITH copies AS (
    SELECT m.study_id, c.image_id,
           lower(regexp_replace(regexp_replace(btrim(c.content), '[[:space:]]+', ' ', 'g'), '[[:punct:][:space:]]+$', '')) AS norm,
           count(*) AS n
      FROM public.study_caption_mappings m
      JOIN public.captions c ON c.id = m.caption_id
      JOIN public.studies s ON s.id = m.study_id
     WHERE s.is_hidden IS NOT TRUE AND coalesce(btrim(c.content), '') <> ''
     GROUP BY 1, 2, 3 HAVING count(*) > 1
  ), per_study AS (
    SELECT study_id, sum(n - 1)::integer AS extra FROM copies GROUP BY study_id
  )
  SELECT coalesce(sum(extra), 0)::integer,
         coalesce((array_agg(study_id::text ORDER BY extra DESC, study_id))[1:5], '{}')
    INTO v_count, v_samples FROM per_study;
  PERFORM public._data_health_record(
    p_key => 'repeated_study_captions', p_count => v_count,
    p_problem_title => public._data_health_count(v_count, 'caption is repeated', 'captions are repeated') || ' inside a study',
    p_pass_title => 'No study shows the same caption twice',
    p_detail => 'Counts extra copies of a caption on the same image in the same visible study. Case, spacing and trailing punctuation are ignored.',
    p_why => 'Participants would rate the same joke on the same picture more than once, which skews the results.',
    p_severity => 'warning', p_samples => v_samples,
    p_sample_path => '/study/{id}', p_sample_label => 'Study',
    p_fix_path => CASE WHEN v_count > 0 THEN '/study/' || v_samples[1] ELSE '/studies' END,
    p_fix_label => 'Review duplicates', p_source => v_source);

  -- 4. Studies that participants can see but that have no captions mapped to them.
  SELECT count(*), coalesce((array_agg(s.id::text ORDER BY s.id))[1:5], '{}')
    INTO v_count, v_samples
    FROM public.studies s
   WHERE s.is_hidden IS NOT TRUE
     AND NOT EXISTS (SELECT 1 FROM public.study_caption_mappings m WHERE m.study_id = s.id);
  PERFORM public._data_health_record(
    p_key => 'studies_missing_captions', p_count => v_count,
    p_problem_title => public._data_health_count(v_count, 'study has', 'studies have') || ' no captions',
    p_pass_title => 'Every visible study has captions',
    p_detail => 'Counts studies that are not hidden and have no captions mapped to them.',
    p_why => 'Participants who open these studies will see nothing to rate.',
    p_severity => 'critical', p_samples => v_samples,
    p_sample_path => '/study/{id}', p_sample_label => 'Study',
    p_fix_path => '/study-caption-mappings', p_fix_label => 'Map captions', p_source => v_source);

  -- 5. Humor flavors that are chosen in the mix but have no visible steps to run.
  SELECT count(*), coalesce((array_agg(f.id::text ORDER BY f.id))[1:5], '{}')
    INTO v_count, v_samples
    FROM public.humor_flavor_mix x
    JOIN public.humor_flavors f ON f.id = x.humor_flavor_id
   WHERE x.caption_count > 0
     AND NOT EXISTS (
       SELECT 1 FROM public.humor_flavor_steps st
        WHERE st.humor_flavor_id = f.id AND st.is_hidden IS NOT TRUE);
  v_first := v_samples[1];
  PERFORM public._data_health_record(
    p_key => 'flavors_without_steps', p_count => v_count,
    p_problem_title => public._data_health_count(v_count, 'humor flavor in the mix has', 'humor flavors in the mix have') || ' no steps',
    p_pass_title => 'Every humor flavor in the mix has steps',
    p_detail => 'Counts flavors with a caption count above zero in the humor mix and no visible steps.',
    p_why => 'The mix asks these flavors for captions, but without steps they cannot write any.',
    p_severity => 'critical', p_samples => v_samples,
    p_sample_path => '/humor-flavor/{id}', p_sample_label => 'Flavor',
    p_fix_path => CASE WHEN v_first IS NOT NULL THEN '/humor-flavor/' || v_first ELSE '/humor-mix' END,
    p_fix_label => 'Add steps', p_source => v_source);
END;
$$;

REVOKE ALL ON FUNCTION public.run_data_health_checks() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.run_data_health_checks() TO authenticated;

-- Rewrite every row in the new format now, before tonight's run.
SELECT public.run_data_health_checks();
