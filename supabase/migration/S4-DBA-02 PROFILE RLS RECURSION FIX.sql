CREATE OR REPLACE FUNCTION public.get_profile_role_for_auth_user()
RETURNS public.user_role
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT profile.role
    FROM public.profiles AS profile
    WHERE profile.id = (SELECT auth.uid())
    LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_profile_role_for_auth_user()
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_profile_role_for_auth_user()
    TO authenticated;

ALTER TABLE public.profiles
    ALTER COLUMN role SET DEFAULT 'employee';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, role)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data ->> 'full_name', 'Development User'),
        'employee'
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.can_create_employee_account()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT count(*) < 25
    FROM public.profiles
    WHERE role = 'employee';
$$;

REVOKE ALL ON FUNCTION public.can_create_employee_account()
    FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_create_employee_account()
    TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.enforce_employee_profile_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    employee_count INTEGER;
BEGIN
    IF NEW.role <> 'employee' THEN
        RETURN NEW;
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext('public.profiles.employee-role-limit'));

    IF TG_OP = 'UPDATE' THEN
        SELECT count(*) INTO employee_count
        FROM public.profiles
        WHERE role = 'employee'
          AND id <> OLD.id;
    ELSE
        SELECT count(*) INTO employee_count
        FROM public.profiles
        WHERE role = 'employee';
    END IF;

    IF employee_count >= 25 THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P0001',
            MESSAGE = 'employee_account_limit_reached';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_employee_profile_limit ON public.profiles;
CREATE TRIGGER enforce_employee_profile_limit
    BEFORE INSERT OR UPDATE OF role ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.enforce_employee_profile_limit();

DROP POLICY IF EXISTS "Profiles are viewable by owners and superadmins"
    ON public.profiles;
CREATE POLICY "Profiles are viewable by owners and superadmins"
    ON public.profiles
    FOR SELECT
    USING (
        auth.uid() = id
        OR (SELECT public.get_profile_role_for_auth_user()) = 'superadmin'
    );

DROP POLICY IF EXISTS "Users can update own profile"
    ON public.profiles;
CREATE POLICY "Users can update own profile"
    ON public.profiles
    FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (
        auth.uid() = id
        AND role = (SELECT public.get_profile_role_for_auth_user())
    );

DROP POLICY IF EXISTS "Superadmins have full control over profiles"
    ON public.profiles;
CREATE POLICY "Superadmins have full control over profiles"
    ON public.profiles
    FOR ALL
    USING ((SELECT public.get_profile_role_for_auth_user()) = 'superadmin');
