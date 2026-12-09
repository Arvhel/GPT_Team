BEGIN;

ALTER TABLE public.employees
    ADD COLUMN IF NOT EXISTS separation_date DATE;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'employees_separation_date_not_before_hire_date'
          AND conrelid = 'public.employees'::regclass
    ) THEN
        ALTER TABLE public.employees
            ADD CONSTRAINT employees_separation_date_not_before_hire_date
            CHECK (
                separation_date IS NULL
                OR separation_date >= hire_date
            );
    END IF;
END;
$$;

COMMIT;
