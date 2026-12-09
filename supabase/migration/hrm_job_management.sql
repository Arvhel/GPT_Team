BEGIN;

CREATE TABLE IF NOT EXISTS public.jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL CHECK (btrim(title) <> ''),
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE UNIQUE INDEX IF NOT EXISTS jobs_title_unique_lower_idx
    ON public.jobs (lower(btrim(title)));

ALTER TABLE public.employees
    ADD COLUMN IF NOT EXISTS job_id UUID
    REFERENCES public.jobs(id) ON DELETE RESTRICT;

INSERT INTO public.jobs (title)
SELECT DISTINCT ON (
    lower(btrim(coalesce(nullif(btrim(employee.position), ''), employee.job_title)))
)
    btrim(coalesce(nullif(btrim(employee.position), ''), employee.job_title))
FROM public.employees AS employee
WHERE nullif(
    btrim(coalesce(nullif(btrim(employee.position), ''), employee.job_title)),
    ''
) IS NOT NULL
ORDER BY
    lower(btrim(coalesce(nullif(btrim(employee.position), ''), employee.job_title))),
    btrim(coalesce(nullif(btrim(employee.position), ''), employee.job_title))
ON CONFLICT DO NOTHING;

UPDATE public.employees AS employee
SET job_id = job.id
FROM public.jobs AS job
WHERE employee.job_id IS NULL
  AND lower(btrim(job.title)) = lower(
      btrim(coalesce(nullif(btrim(employee.position), ''), employee.job_title))
  );

ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.jobs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.jobs TO authenticated;

DROP POLICY IF EXISTS "Authenticated users can view jobs" ON public.jobs;
DROP POLICY IF EXISTS "HR admins can create jobs" ON public.jobs;
DROP POLICY IF EXISTS "HR admins can update jobs" ON public.jobs;
DROP POLICY IF EXISTS "HR admins can delete jobs" ON public.jobs;

CREATE POLICY "Authenticated users can view jobs"
    ON public.jobs FOR SELECT TO authenticated
    USING (true);

CREATE POLICY "HR admins can create jobs"
    ON public.jobs FOR INSERT TO authenticated
    WITH CHECK ((SELECT public.is_hr_admin()));

CREATE POLICY "HR admins can update jobs"
    ON public.jobs FOR UPDATE TO authenticated
    USING ((SELECT public.is_hr_admin()))
    WITH CHECK ((SELECT public.is_hr_admin()));

CREATE POLICY "HR admins can delete jobs"
    ON public.jobs FOR DELETE TO authenticated
    USING ((SELECT public.is_hr_admin()));

COMMIT;
