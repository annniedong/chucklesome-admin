-- Iteration 2 of the data-health checks.
--   * Two new checks: failed caption tasks and humor flavors in the mix with no steps.
--   * Thresholds move into public.data_health_settings so they can be tuned against
--     real data from the Supabase table editor, without another migration.
-- Requires 20261110000000_data_health_checks.sql.

CREATE TABLE IF NOT EXISTS public.data_health_settings (
  setting_key text PRIMARY KEY,
  int_value integer NOT NULL CHECK (int_value > 0),
  description text NOT NULL
);

INSERT INTO public.data_health_settings (setting_key, int_value, description) VALUES
  ('stuck_lease_minutes', 15, 'A running caption task whose worker lease expired this many minutes ago counts as stuck.'),
  ('stuck_queue_minutes', 60, 'A caption task that has been queued and available for this many minutes counts as stuck.'),
  ('failed_task_hours', 24, 'Failed caption tasks from the last this-many hours are reported.')
ON CONFLICT (setting_key) DO NOTHING;

ALTER TABLE public.data_health_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Superadmins read data health settings" ON public.data_health_settings;
CREATE POLICY "Superadmins read data health settings"
  ON public.data_health_settings FOR SELECT TO authenticated
  USING ((SELECT public.is_superadmin(auth.uid())));

DROP POLICY IF EXISTS "Superadmins update data health settings" ON public.data_health_settings;
CREATE POLICY "Superadmins update data health settings"
  ON public.data_health_settings FOR UPDATE TO authenticated
  USING ((SELECT public.is_superadmin(auth.uid())))
  WITH CHECK ((SELECT public.is_superadmin(auth.uid())));

REVOKE ALL ON public.data_health_settings FROM anon, authenticated;
GRANT SELECT, UPDATE ON public.data_health_settings TO authenticated;

-- Writes one finding. Internal: only run_data_health_checks() calls it.
CREATE OR REPLACE FUNCTION public._data_health_record(
  p_key text, p_title text, p_detail text, p_severity text,
  p_count integer, p_samples text[], p_fix_path text
) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.data_health_findings AS f
    (check_key, title, detail, severity, affected_count, sample_ids, fix_path, checked_at)
  VALUES (p_key, p_title, p_detail, p_severity, p_count, coalesce(p_samples, '{}'), p_fix_path, now())
  ON CONFLICT (check_key) DO UPDATE SET
    title = excluded.title, detail = excluded.detail, severity = excluded.severity,
    affected_count = excluded.affected_count, sample_ids = excluded.sample_ids,
    fix_path = excluded.fix_path, checked_at = excluded.checked_at;
$$;
REVOKE ALL ON FUNCTION public._data_health_record(text, text, text, text, integer, text[], text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.run_data_health_checks()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_count integer;
  v_samples text[];
  v_lease integer;
  v_queue integer;
  v_failed integer;
BEGIN
  -- pg_cron runs with no JWT; anyone else must be a non-anonymous superadmin.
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
  SELECT count(*), coalesce((array_agg(job_id::text ORDER BY updated_at))[1:5], '{}')
    INTO v_count, v_samples
    FROM public.caption_generation_tasks
   WHERE (status = 'running' AND lease_expires_at < now() - make_interval(mins => v_lease))
      OR (status = 'queued' AND available_at < now() - make_interval(mins => v_queue));
  PERFORM public._data_health_record('stuck_caption_jobs', 'Stuck caption jobs',
    format('Caption tasks whose worker lease expired over %s minutes ago, or that have been queued for over %s minutes.', v_lease, v_queue),
    'critical', v_count, v_samples, '/caption-jobs');

  -- 2. Caption tasks that failed recently.
  SELECT count(*), coalesce((array_agg(job_id::text ORDER BY updated_at DESC))[1:5], '{}')
    INTO v_count, v_samples
    FROM public.caption_generation_tasks
   WHERE status = 'failed' AND updated_at > now() - make_interval(hours => v_failed);
  PERFORM public._data_health_record('failed_caption_tasks', 'Failed caption tasks',
    format('Caption tasks that failed in the last %s hours. Open the job to see the error.', v_failed),
    'critical', v_count, v_samples, '/caption-jobs');

  -- 3. Duplicate images: more than one row for the same file. Counts the extras.
  WITH dupes AS (
    SELECT url, count(*) AS copies, min(id::text) AS first_id
      FROM public.images
     WHERE url IS NOT NULL AND url <> ''
     GROUP BY url HAVING count(*) > 1
  )
  SELECT coalesce(sum(copies - 1), 0)::integer, coalesce((array_agg(first_id ORDER BY copies DESC))[1:5], '{}')
    INTO v_count, v_samples FROM dupes;
  PERFORM public._data_health_record('duplicate_images', 'Duplicate images',
    'Extra image rows that point at a file another image already uses.',
    'warning', v_count, v_samples, '/images');

  -- 4. Studies that participants can see but that have no captions mapped to them.
  SELECT count(*), coalesce((array_agg(s.id::text ORDER BY s.id))[1:5], '{}')
    INTO v_count, v_samples
    FROM public.studies s
   WHERE s.is_hidden IS NOT TRUE
     AND NOT EXISTS (SELECT 1 FROM public.study_caption_mappings m WHERE m.study_id = s.id);
  PERFORM public._data_health_record('studies_missing_captions', 'Studies missing caption mappings',
    'Visible studies that have no captions mapped to them, so participants would see nothing.',
    'critical', v_count, v_samples, '/study-caption-mappings');

  -- 5. Humor flavors that are chosen in the mix but have no visible steps to run.
  SELECT count(*), coalesce((array_agg(f.slug ORDER BY f.slug))[1:5], '{}')
    INTO v_count, v_samples
    FROM public.humor_flavor_mix x
    JOIN public.humor_flavors f ON f.id = x.humor_flavor_id
   WHERE x.caption_count > 0
     AND NOT EXISTS (
       SELECT 1 FROM public.humor_flavor_steps st
        WHERE st.humor_flavor_id = f.id AND st.is_hidden IS NOT TRUE);
  PERFORM public._data_health_record('flavors_without_steps', 'Flavors in the mix with no steps',
    'Humor flavors the mix asks for, but that have no visible steps, so they cannot write captions.',
    'critical', v_count, v_samples, '/humor-mix');
END;
$$;

REVOKE ALL ON FUNCTION public.run_data_health_checks() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.run_data_health_checks() TO authenticated;

-- Refill the table now so the new checks appear before tonight's run.
SELECT public.run_data_health_checks();
