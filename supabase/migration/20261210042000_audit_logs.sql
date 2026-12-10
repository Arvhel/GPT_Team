CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    action_type TEXT NOT NULL,
    module TEXT NOT NULL,
    record_id TEXT,
    details JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx
    ON public.audit_logs (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS audit_logs_user_created_at_idx
    ON public.audit_logs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_action_module_created_at_idx
    ON public.audit_logs (action_type, module, created_at DESC);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_current_user_superadmin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles AS profile
        WHERE profile.id = (SELECT auth.uid())
          AND profile.role::TEXT = 'superadmin'
    );
$$;

REVOKE ALL ON FUNCTION public.is_current_user_superadmin()
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_current_user_superadmin()
    TO authenticated;

CREATE OR REPLACE FUNCTION public.get_audit_log_users()
RETURNS TABLE (
    id UUID,
    email TEXT,
    full_name TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
BEGIN
    IF (SELECT auth.uid()) IS NULL
       OR NOT public.is_current_user_superadmin() THEN
        RAISE EXCEPTION 'You are not authorized to view audit log users.'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT profile.id, profile.email, profile.full_name
    FROM public.profiles AS profile
    ORDER BY profile.full_name NULLS LAST, profile.email;
END;
$$;

REVOKE ALL ON FUNCTION public.get_audit_log_users()
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_audit_log_users()
    TO authenticated;

DO $$
DECLARE
    policy_name TEXT;
BEGIN
    FOR policy_name IN
        SELECT policyname
        FROM pg_catalog.pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'audit_logs'
    LOOP
        EXECUTE format(
            'DROP POLICY %I ON public.audit_logs',
            policy_name
        );
    END LOOP;
END;
$$;

CREATE POLICY "Superadmins can view audit logs"
    ON public.audit_logs
    FOR SELECT
    TO authenticated
    USING ((SELECT public.is_current_user_superadmin()));

REVOKE ALL ON TABLE public.audit_logs
    FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.audit_logs TO authenticated;

CREATE OR REPLACE FUNCTION public.capture_audit_log()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
DECLARE
    v_action_type TEXT;
    v_record JSONB;
    v_old_record JSONB;
    v_new_record JSONB;
    v_record_id TEXT;
    v_changed_fields TEXT[];
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_action_type := 'CREATE';
        v_record := to_jsonb(NEW);

        SELECT COALESCE(
            array_agg(field.key ORDER BY field.key),
            ARRAY[]::TEXT[]
        )
        INTO v_changed_fields
        FROM jsonb_each(v_record) AS field(key, value)
        WHERE field.key <> 'updated_at';
    ELSIF TG_OP = 'UPDATE' THEN
        v_action_type := 'UPDATE';
        v_old_record := to_jsonb(OLD);
        v_new_record := to_jsonb(NEW);
        v_record := v_new_record;

        SELECT COALESCE(
            array_agg(
                COALESCE(new_field.key, old_field.key)
                ORDER BY COALESCE(new_field.key, old_field.key)
            ),
            ARRAY[]::TEXT[]
        )
        INTO v_changed_fields
        FROM jsonb_each(v_old_record) AS old_field(key, value)
        FULL OUTER JOIN jsonb_each(v_new_record) AS new_field(key, value)
            USING (key)
        WHERE old_field.value IS DISTINCT FROM new_field.value
          AND COALESCE(new_field.key, old_field.key) <> 'updated_at';

        IF cardinality(v_changed_fields) = 0 THEN
            RETURN NEW;
        END IF;
    ELSE
        v_action_type := 'DELETE';
        v_record := to_jsonb(OLD);

        SELECT COALESCE(
            array_agg(field.key ORDER BY field.key),
            ARRAY[]::TEXT[]
        )
        INTO v_changed_fields
        FROM jsonb_each(v_record) AS field(key, value)
        WHERE field.key <> 'updated_at';
    END IF;

    v_record_id := COALESCE(
        v_record ->> 'id',
        v_record ->> 'product_id',
        v_record ->> 'sale_id',
        v_record ->> 'employee_id',
        v_record ->> 'customer_id'
    );

    INSERT INTO public.audit_logs (
        user_id,
        action_type,
        module,
        record_id,
        details
    )
    VALUES (
        (SELECT auth.uid()),
        v_action_type,
        TG_TABLE_NAME,
        v_record_id,
        jsonb_build_object('changed_fields', to_jsonb(v_changed_fields))
    );

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.capture_audit_log()
    FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
    table_name TEXT;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'profiles',
        'customers',
        'products',
        'product_categories',
        'product_inventory',
        'product_price_history',
        'employees',
        'departments',
        'jobs',
        'employee_job_history',
        'sales',
        'sale_items',
        'sale_payments'
    ]
    LOOP
        IF to_regclass(format('public.%I', table_name)) IS NOT NULL THEN
            EXECUTE format(
                'DROP TRIGGER IF EXISTS audit_log_capture ON public.%I',
                table_name
            );
            EXECUTE format(
                'CREATE TRIGGER audit_log_capture
                 AFTER INSERT OR UPDATE OR DELETE ON public.%I
                 FOR EACH ROW EXECUTE FUNCTION public.capture_audit_log()',
                table_name
            );
        END IF;
    END LOOP;
END;
$$;

NOTIFY pgrst, 'reload schema';
