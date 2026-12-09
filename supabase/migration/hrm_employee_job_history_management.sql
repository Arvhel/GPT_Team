BEGIN;

CREATE TABLE IF NOT EXISTS public.employee_job_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
    department_id UUID REFERENCES public.departments(id) ON DELETE RESTRICT,
    job_title TEXT NOT NULL,
    employment_type public.employment_type,
    effective_date DATE NOT NULL,
    end_date DATE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    previous_job_id UUID REFERENCES public.jobs(id) ON DELETE RESTRICT,
    new_job_id UUID REFERENCES public.jobs(id) ON DELETE RESTRICT,
    previous_department_id UUID REFERENCES public.departments(id) ON DELETE RESTRICT,
    new_department_id UUID REFERENCES public.departments(id) ON DELETE RESTRICT,
    CONSTRAINT chk_employee_job_history_dates
        CHECK (end_date IS NULL OR end_date >= effective_date)
);

ALTER TABLE public.employee_job_history
    ADD COLUMN IF NOT EXISTS previous_job_id UUID
        REFERENCES public.jobs(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS new_job_id UUID
        REFERENCES public.jobs(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS previous_department_id UUID
        REFERENCES public.departments(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS new_department_id UUID
        REFERENCES public.departments(id) ON DELETE RESTRICT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.employee_job_history'::regclass
          AND conname = 'employee_job_history_previous_job_id_fkey'
    ) THEN
        ALTER TABLE public.employee_job_history
            ADD CONSTRAINT employee_job_history_previous_job_id_fkey
            FOREIGN KEY (previous_job_id) REFERENCES public.jobs(id) ON DELETE RESTRICT;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.employee_job_history'::regclass
          AND conname = 'employee_job_history_new_job_id_fkey'
    ) THEN
        ALTER TABLE public.employee_job_history
            ADD CONSTRAINT employee_job_history_new_job_id_fkey
            FOREIGN KEY (new_job_id) REFERENCES public.jobs(id) ON DELETE RESTRICT;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.employee_job_history'::regclass
          AND conname = 'employee_job_history_previous_department_id_fkey'
    ) THEN
        ALTER TABLE public.employee_job_history
            ADD CONSTRAINT employee_job_history_previous_department_id_fkey
            FOREIGN KEY (previous_department_id)
            REFERENCES public.departments(id) ON DELETE RESTRICT;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.employee_job_history'::regclass
          AND conname = 'employee_job_history_new_department_id_fkey'
    ) THEN
        ALTER TABLE public.employee_job_history
            ADD CONSTRAINT employee_job_history_new_department_id_fkey
            FOREIGN KEY (new_department_id)
            REFERENCES public.departments(id) ON DELETE RESTRICT;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.employee_job_history'::regclass
          AND conname = 'chk_employee_job_history_dates'
    ) THEN
        ALTER TABLE public.employee_job_history
            ADD CONSTRAINT chk_employee_job_history_dates
            CHECK (end_date IS NULL OR end_date >= effective_date);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.employee_job_history'::regclass
          AND conname = 'uq_employee_job_history_employee_effective_date'
    ) THEN
        IF EXISTS (
            SELECT 1
            FROM public.employee_job_history
            GROUP BY employee_id, effective_date
            HAVING count(*) > 1
        ) THEN
            RAISE EXCEPTION
                'Resolve duplicate employee_job_history employee_id/effective_date rows before applying the unique constraint.';
        END IF;

        ALTER TABLE public.employee_job_history
            ADD CONSTRAINT uq_employee_job_history_employee_effective_date
            UNIQUE (employee_id, effective_date);
    END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_employee_job_history_emp_eff_date
    ON public.employee_job_history (employee_id, effective_date DESC);
CREATE INDEX IF NOT EXISTS idx_employee_job_history_previous_job_id
    ON public.employee_job_history (previous_job_id);
CREATE INDEX IF NOT EXISTS idx_employee_job_history_new_job_id
    ON public.employee_job_history (new_job_id);
CREATE INDEX IF NOT EXISTS idx_employee_job_history_previous_department_id
    ON public.employee_job_history (previous_department_id);
CREATE INDEX IF NOT EXISTS idx_employee_job_history_new_department_id
    ON public.employee_job_history (new_department_id);

ALTER TABLE public.employee_job_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.employee_job_history FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
    ON public.employee_job_history TO authenticated;

DROP POLICY IF EXISTS "HR admins can manage employee job history"
    ON public.employee_job_history;
DROP POLICY IF EXISTS "Employees and HR admins can view employee job history"
    ON public.employee_job_history;
CREATE POLICY "Employees and HR admins can view employee job history"
    ON public.employee_job_history FOR SELECT TO authenticated
    USING (
        (SELECT public.is_hr_admin())
        OR EXISTS (
            SELECT 1
            FROM public.employees AS employee
            WHERE employee.id = employee_job_history.employee_id
              AND employee.profile_id = (SELECT auth.uid())
        )
    );
CREATE POLICY "HR admins can manage employee job history"
    ON public.employee_job_history FOR ALL TO authenticated
    USING ((SELECT public.is_hr_admin()))
    WITH CHECK ((SELECT public.is_hr_admin()));

COMMIT;
