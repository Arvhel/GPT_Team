BEGIN;

CREATE TABLE IF NOT EXISTS public.employee_salaries (
    employee_id UUID PRIMARY KEY
        REFERENCES public.employees(id) ON DELETE CASCADE,
    salary NUMERIC(12, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'employees'
          AND column_name = 'salary'
    ) THEN
        EXECUTE $backfill$
            INSERT INTO public.employee_salaries (employee_id, salary)
            SELECT id, salary
            FROM public.employees
            WHERE salary IS NOT NULL
            ON CONFLICT (employee_id) DO UPDATE
            SET salary = EXCLUDED.salary,
                updated_at = now()
        $backfill$;
    END IF;
END;
$$;

ALTER TABLE public.employees
    DROP COLUMN IF EXISTS salary;

ALTER TABLE public.employee_salaries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.employee_salaries FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
    ON public.employee_salaries TO authenticated;

DROP POLICY IF EXISTS "HR admins can manage employee salaries"
    ON public.employee_salaries;
CREATE POLICY "HR admins can manage employee salaries"
    ON public.employee_salaries FOR ALL TO authenticated
    USING ((SELECT public.is_hr_admin()))
    WITH CHECK ((SELECT public.is_hr_admin()));

COMMIT;
