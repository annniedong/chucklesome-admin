-- Nightly data-health checks for the admin console's "Needs attention" panel.
-- A pg_cron job runs public.run_data_health_checks() every night and stores one row
-- per check in public.data_health_findings. Superadmins read the rows with their own
-- JWT and can re-run the checks on demand; nothing else can write to the table.
--
-- Checks:
--   stuck_caption_jobs        caption tasks that stopped making progress
--   duplicate_images          several images pointing at the same file
--   studies_missing_captions  visible studies with no caption mappings

CREATE TABLE IF NOT EXISTS public.data_health_findings (
  check_key text PRIMARY KEY,
  title text NOT NULL,
  detail text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('warning', 'critical')),
  affected_count integer NOT NULL CHECK (affected_count >= 0),
  sample_ids text[] NOT NULL DEFAULT '{}',
  fix_path text NOT NULL,
  checked_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.data_health_findings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Superadmins read data health findings" ON public.data_health_findings;
CREATE POLICY "Superadmins read data health findings"
  ON public.data_health_findings FOR SELECT TO authenticated
  USING ((SELECT public.is_superadmin(auth.uid())));

REVOKE ALL ON public.data_health_findings FROM anon, authenticated;
GRANT SELECT ON public.data_health_findings TO authenticated;

CREATE OR REPLACE FUNCTION public.run_data_health_checks()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_count integer;
  v_samples text[];
BEGIN
  -- pg_cron runs with no JWT; anyone else must be a non-anonymous superadmin.
  IF auth.uid() IS NOT NULL AND (
    coalesce(auth.jwt()->>'is_anonymous', 'false') <> 'false'
    OR public.is_superadmin(auth.uid()) IS NOT TRUE
  ) THEN
    RAISE EXCEPTION 'Superadmin access required' USING ERRCODE = '42501';
  END IF;

  -- 1. Caption tasks that stopped making progress: a worker lease that expired more
  --    than 15 minutes ago, or work that has sat in the queue for over an hour.
  SELECT count(*), coalesce((array_agg(job_id::text ORDER BY updated_at))[1:5], '{}')
    INTO v_count, v_samples
    FROM public.caption_generation_tasks
   WHERE (status = 'running' AND lease_expires_at < now() - interval '15 minutes')
      OR (status = 'queued' AND available_at < now() - interval '1 hour');
  INSERT INTO public.data_health_findings AS f
    (check_key, title, detail, severity, affected_count, sample_ids, fix_path, checked_at)
  VALUES (
    'stuck_caption_jobs', 'Stuck caption jobs',
    'Caption tasks whose worker lease expired over 15 minutes ago, or that have been queued for over an hour.',
    'critical', v_count, v_samples, '/caption-jobs', now())
  ON CONFLICT (check_key) DO UPDATE SET
    title = excluded.title, detail = excluded.detail, severity = excluded.severity,
    affected_count = excluded.affected_count, sample_ids = excluded.sample_ids,
    fix_path = excluded.fix_path, checked_at = excluded.checked_at;

  -- 2. Duplicate images: more than one row for the same file. Counts the extras.
  WITH dupes AS (
    SELECT url, count(*) AS copies, min(id::text) AS first_id
      FROM public.images
     WHERE url IS NOT NULL AND url <> ''
     GROUP BY url HAVING count(*) > 1
  )
  SELECT coalesce(sum(copies - 1), 0)::integer, coalesce((array_agg(first_id ORDER BY copies DESC))[1:5], '{}')
    INTO v_count, v_samples FROM dupes;
  INSERT INTO public.data_health_findings AS f
    (check_key, title, detail, severity, affected_count, sample_ids, fix_path, checked_at)
  VALUES (
    'duplicate_images', 'Duplicate images',
    'Extra image rows that point at a file another image already uses.',
    'warning', v_count, v_samples, '/images', now())
  ON CONFLICT (check_key) DO UPDATE SET
    title = excluded.title, detail = excluded.detail, severity = excluded.severity,
    affected_count = excluded.affected_count, sample_ids = excluded.sample_ids,
    fix_path = excluded.fix_path, checked_at = excluded.checked_at;

  -- 3. Studies that participants can see but that have no captions mapped to them.
  SELECT count(*), coalesce((array_agg(s.id::text ORDER BY s.id))[1:5], '{}')
    INTO v_count, v_samples
    FROM public.studies s
   WHERE s.is_hidden IS NOT TRUE
     AND NOT EXISTS (SELECT 1 FROM public.study_caption_mappings m WHERE m.study_id = s.id);
  INSERT INTO public.data_health_findings AS f
    (check_key, title, detail, severity, affected_count, sample_ids, fix_path, checked_at)
  VALUES (
    'studies_missing_captions', 'Studies missing caption mappings',
    'Visible studies that have no captions mapped to them, so participants would see nothing.',
    'critical', v_count, v_samples, '/study-caption-mappings', now())
  ON CONFLICT (check_key) DO UPDATE SET
    title = excluded.title, detail = excluded.detail, severity = excluded.severity,
    affected_count = excluded.affected_count, sample_ids = excluded.sample_ids,
    fix_path = excluded.fix_path, checked_at = excluded.checked_at;
END;
$$;

REVOKE ALL ON FUNCTION public.run_data_health_checks() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.run_data_health_checks() TO authenticated;

-- Nightly at 07:00 UTC (3am Eastern). Unschedule first so re-applying is safe.
CREATE EXTENSION IF NOT EXISTS pg_cron;
DO $cron$
BEGIN
  PERFORM cron.unschedule('data-health-nightly');
EXCEPTION WHEN OTHERS THEN
  NULL;
END
$cron$;
SELECT cron.schedule('data-health-nightly', '0 7 * * *', 'select public.run_data_health_checks()');

-- Fill the table now so the panel has something to show before the first night.
SELECT public.run_data_health_checks();
