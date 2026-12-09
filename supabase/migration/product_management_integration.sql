CREATE OR REPLACE FUNCTION public.is_product_manager()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles AS profile
        WHERE profile.id = (SELECT auth.uid())
          AND profile.role::TEXT IN ('superadmin', 'admin', 'product_manager')
    );
$$;

REVOKE ALL ON FUNCTION public.is_product_manager() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_product_manager() TO authenticated;

ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_inventory ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_categories FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.product_inventory FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.product_categories TO authenticated;
GRANT SELECT ON public.product_inventory TO authenticated;

DROP POLICY IF EXISTS "Product and sales teams can view categories"
    ON public.product_categories;
CREATE POLICY "Product and sales teams can view categories"
    ON public.product_categories FOR SELECT
    TO authenticated
    USING (
        (SELECT public.is_product_manager())
        OR (SELECT public.is_sales_manager())
    );

DROP POLICY IF EXISTS "Product and sales teams can view inventory"
    ON public.product_inventory;
CREATE POLICY "Product and sales teams can view inventory"
    ON public.product_inventory FOR SELECT
    TO authenticated
    USING (
        (SELECT public.is_product_manager())
        OR (SELECT public.is_sales_manager())
    );

CREATE OR REPLACE FUNCTION public.save_product(
    p_product_id UUID,
    p_category_id UUID,
    p_sku TEXT,
    p_name TEXT,
    p_description TEXT,
    p_unit_price NUMERIC(12, 2),
    p_cost_price NUMERIC(12, 2),
    p_stock_quantity INTEGER,
    p_status TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_product_id UUID;
    v_existing_status public.product_status;
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT public.is_product_manager() THEN
        RAISE EXCEPTION 'You are not authorized to manage products.';
    END IF;

    IF p_sku IS NULL OR length(btrim(p_sku)) NOT BETWEEN 1 AND 64
       OR p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 1 AND 200
       OR (p_description IS NOT NULL AND length(p_description) > 2000)
       OR p_unit_price IS NULL OR p_unit_price < 0
       OR (p_cost_price IS NOT NULL AND p_cost_price < 0)
       OR p_stock_quantity IS NULL OR p_stock_quantity < 0
       OR p_status IS NULL
       OR p_status NOT IN ('draft', 'active', 'archived', 'out_of_stock') THEN
        RAISE EXCEPTION 'The product details are invalid.';
    END IF;

    IF p_product_id IS NULL THEN
        INSERT INTO public.products (
            category_id,
            sku,
            name,
            description,
            unit_price,
            cost_price,
            status,
            user_id
        )
        VALUES (
            p_category_id,
            upper(btrim(p_sku)),
            btrim(p_name),
            NULLIF(btrim(p_description), ''),
            p_unit_price,
            p_cost_price,
            p_status::public.product_status,
            (SELECT auth.uid())
        )
        RETURNING id INTO v_product_id;
    ELSE
        SELECT status
        INTO v_existing_status
        FROM public.products
        WHERE id = p_product_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RETURN NULL;
        END IF;

        IF v_existing_status <> 'archived' AND p_status = 'archived' THEN
            RAISE EXCEPTION 'Use the archive action to archive a product.';
        END IF;

        IF v_existing_status = 'archived' AND p_status <> 'archived' THEN
            RAISE EXCEPTION 'Use the restore action to restore a product.';
        END IF;

        UPDATE public.products
        SET
            category_id = p_category_id,
            sku = upper(btrim(p_sku)),
            name = btrim(p_name),
            description = NULLIF(btrim(p_description), ''),
            unit_price = p_unit_price,
            cost_price = p_cost_price,
            status = p_status::public.product_status,
            updated_at = now()
        WHERE id = p_product_id
        RETURNING id INTO v_product_id;
    END IF;

    INSERT INTO public.product_inventory (product_id, stock_quantity)
    VALUES (v_product_id, p_stock_quantity)
    ON CONFLICT (product_id)
    DO UPDATE SET
        stock_quantity = EXCLUDED.stock_quantity,
        updated_at = now();

    RETURN v_product_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_product(
    UUID, UUID, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, INTEGER, TEXT
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_product(
    UUID, UUID, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, INTEGER, TEXT
) TO authenticated;

CREATE OR REPLACE FUNCTION public.archive_product(p_product_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_product_id UUID;
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT public.is_product_manager() THEN
        RAISE EXCEPTION 'You are not authorized to manage products.';
    END IF;

    PERFORM id
    FROM public.products
    WHERE id = p_product_id
      AND status <> 'archived'
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.sale_items AS item
        INNER JOIN public.sales AS sale ON sale.id = item.sale_id
        WHERE item.product_id = p_product_id
          AND sale.status = 'pending'
    ) THEN
        RAISE EXCEPTION
            'Product is used in a pending sale. Complete or cancel the sale before archiving it.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.product_inventory AS inventory
        WHERE inventory.product_id = p_product_id
          AND inventory.stock_quantity > 0
    ) THEN
        RAISE EXCEPTION
            'Product has stock on hand. Set the inventory quantity to zero before archiving it.';
    END IF;

    UPDATE public.products
    SET status = 'archived', updated_at = now()
    WHERE id = p_product_id
    RETURNING id INTO v_product_id;

    RETURN v_product_id;
END;
$$;

REVOKE ALL ON FUNCTION public.archive_product(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_product(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_product(p_product_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_product_id UUID;
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT public.is_product_manager() THEN
        RAISE EXCEPTION 'You are not authorized to manage products.';
    END IF;

    UPDATE public.products
    SET status = 'active', updated_at = now()
    WHERE id = p_product_id
      AND status = 'archived'
    RETURNING id INTO v_product_id;

    RETURN v_product_id;
END;
$$;

REVOKE ALL ON FUNCTION public.restore_product(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_product(UUID) TO authenticated;

CREATE TABLE IF NOT EXISTS public.product_price_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL
        REFERENCES public.products(id) ON DELETE CASCADE,
    unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0.00),
    cost_price NUMERIC(12, 2) CHECK (cost_price >= 0.00),
    effective_at TIMESTAMPTZ NOT NULL,
    notes TEXT,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_product_price_history_lookup
    ON public.product_price_history (product_id, effective_at DESC, created_at DESC);

ALTER TABLE public.product_price_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_price_history FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.product_price_history TO authenticated;

DROP POLICY IF EXISTS "Price history viewable by authenticated users"
    ON public.product_price_history;
DROP POLICY IF EXISTS "Price history manageable by product admins and superadmins"
    ON public.product_price_history;
DROP POLICY IF EXISTS "Product and sales teams can view price history"
    ON public.product_price_history;
CREATE POLICY "Product and sales teams can view price history"
    ON public.product_price_history FOR SELECT
    TO authenticated
    USING (
        (SELECT public.is_product_manager())
        OR (SELECT public.is_sales_manager())
    );

CREATE OR REPLACE FUNCTION public.get_product_prices_as_of(
    p_product_ids UUID[],
    p_as_of_date TIMESTAMPTZ DEFAULT now()
)
RETURNS TABLE (
    product_id UUID,
    unit_price NUMERIC(12, 2),
    cost_price NUMERIC(12, 2),
    effective_at TIMESTAMPTZ,
    price_source TEXT
)
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT
        product.id AS product_id,
        COALESCE(history.unit_price, product.unit_price) AS unit_price,
        COALESCE(history.cost_price, product.cost_price) AS cost_price,
        COALESCE(history.effective_at, product.created_at) AS effective_at,
        CASE
            WHEN history.id IS NOT NULL THEN 'price_history'
            ELSE 'current_product_price'
        END AS price_source
    FROM public.products AS product
    LEFT JOIN LATERAL (
        SELECT
            item.id,
            item.unit_price,
            item.cost_price,
            item.effective_at
        FROM public.product_price_history AS item
        WHERE item.product_id = product.id
          AND item.effective_at <= p_as_of_date
        ORDER BY item.effective_at DESC, item.created_at DESC
        LIMIT 1
    ) AS history ON true
    WHERE product.id = ANY(p_product_ids);
$$;

REVOKE ALL ON FUNCTION public.get_product_prices_as_of(UUID[], TIMESTAMPTZ)
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_product_prices_as_of(UUID[], TIMESTAMPTZ)
    TO authenticated;

CREATE OR REPLACE FUNCTION public.add_product_price_history(
    p_product_id UUID,
    p_unit_price NUMERIC,
    p_cost_price NUMERIC,
    p_effective_at TIMESTAMPTZ,
    p_notes TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_price_history_id UUID;
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT public.is_product_manager() THEN
        RAISE EXCEPTION 'You are not authorized to manage product prices.'
            USING ERRCODE = '42501';
    END IF;

    IF p_product_id IS NULL
       OR p_unit_price IS NULL
       OR p_unit_price < 0
       OR p_unit_price > 9999999999.99
       OR p_unit_price <> round(p_unit_price, 2)
       OR (p_cost_price IS NOT NULL AND (
           p_cost_price < 0
           OR p_cost_price > 9999999999.99
           OR p_cost_price <> round(p_cost_price, 2)
       ))
       OR p_effective_at IS NULL THEN
        RAISE EXCEPTION 'Invalid product price details.'
            USING ERRCODE = '22023';
    END IF;

    PERFORM product.id
    FROM public.products AS product
    WHERE product.id = p_product_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    INSERT INTO public.product_price_history (
        product_id,
        unit_price,
        cost_price,
        effective_at,
        notes,
        created_by
    )
    VALUES (
        p_product_id,
        p_unit_price,
        p_cost_price,
        p_effective_at,
        NULLIF(btrim(p_notes), ''),
        (SELECT auth.uid())
    )
    RETURNING id INTO v_price_history_id;

    RETURN v_price_history_id;
END;
$$;

REVOKE ALL ON FUNCTION public.add_product_price_history(
    UUID, NUMERIC, NUMERIC, TIMESTAMPTZ, TEXT
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_product_price_history(
    UUID, NUMERIC, NUMERIC, TIMESTAMPTZ, TEXT
) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_product_price_history(
    p_product_id UUID,
    p_price_history_id UUID,
    p_unit_price NUMERIC,
    p_cost_price NUMERIC,
    p_effective_at TIMESTAMPTZ,
    p_notes TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_price_history_id UUID;
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT public.is_product_manager() THEN
        RAISE EXCEPTION 'You are not authorized to manage product prices.'
            USING ERRCODE = '42501';
    END IF;

    IF p_product_id IS NULL
       OR p_price_history_id IS NULL
       OR p_unit_price IS NULL
       OR p_unit_price < 0
       OR p_unit_price > 9999999999.99
       OR p_unit_price <> round(p_unit_price, 2)
       OR (p_cost_price IS NOT NULL AND (
           p_cost_price < 0
           OR p_cost_price > 9999999999.99
           OR p_cost_price <> round(p_cost_price, 2)
       ))
       OR p_effective_at IS NULL THEN
        RAISE EXCEPTION 'Invalid product price details.'
            USING ERRCODE = '22023';
    END IF;

    PERFORM product.id
    FROM public.products AS product
    WHERE product.id = p_product_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    UPDATE public.product_price_history
    SET
        unit_price = p_unit_price,
        cost_price = p_cost_price,
        effective_at = p_effective_at,
        notes = NULLIF(btrim(p_notes), '')
    WHERE id = p_price_history_id
      AND product_id = p_product_id
    RETURNING id INTO v_price_history_id;

    RETURN v_price_history_id;
END;
$$;

REVOKE ALL ON FUNCTION public.update_product_price_history(
    UUID, UUID, NUMERIC, NUMERIC, TIMESTAMPTZ, TEXT
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_product_price_history(
    UUID, UUID, NUMERIC, NUMERIC, TIMESTAMPTZ, TEXT
) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_product_price_history(
    p_product_id UUID,
    p_price_history_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_price_history_id UUID;
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT public.is_product_manager() THEN
        RAISE EXCEPTION 'You are not authorized to manage product prices.'
            USING ERRCODE = '42501';
    END IF;

    IF p_product_id IS NULL OR p_price_history_id IS NULL THEN
        RAISE EXCEPTION 'Invalid product price details.'
            USING ERRCODE = '22023';
    END IF;

    PERFORM product.id
    FROM public.products AS product
    WHERE product.id = p_product_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    DELETE FROM public.product_price_history
    WHERE id = p_price_history_id
      AND product_id = p_product_id
    RETURNING id INTO v_price_history_id;

    RETURN v_price_history_id;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_product_price_history(UUID, UUID)
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_product_price_history(UUID, UUID)
    TO authenticated;
