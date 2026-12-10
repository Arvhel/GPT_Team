ALTER TABLE public.sales
    DROP CONSTRAINT IF EXISTS sales_status_check,
    ADD CONSTRAINT sales_status_check
        CHECK (status IN ('pending', 'completed', 'cancelled', 'deleted')),
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS deleted_by UUID
        REFERENCES auth.users(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS status_before_delete TEXT
        CHECK (status_before_delete IS NULL OR status_before_delete IN ('pending', 'completed', 'cancelled')),
    ADD COLUMN IF NOT EXISTS restored_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS restored_by UUID
        REFERENCES auth.users(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS sales_deleted_status_created_at_idx
    ON public.sales(status, created_at DESC);

CREATE TABLE public.sale_lifecycle_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE RESTRICT,
    action TEXT NOT NULL CHECK (action IN ('deleted', 'restored')),
    actor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
    from_status TEXT NOT NULL CHECK (from_status IN ('pending', 'completed', 'cancelled', 'deleted')),
    to_status TEXT NOT NULL CHECK (to_status IN ('pending', 'completed', 'cancelled', 'deleted')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX sale_lifecycle_events_sale_created_at_idx
    ON public.sale_lifecycle_events(sale_id, created_at DESC);

ALTER TABLE public.sale_lifecycle_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sale_lifecycle_events FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.update_sale_status_transaction(
    p_sale_id UUID,
    p_status TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_sale public.sales%ROWTYPE;
    v_item RECORD;
    v_stock_quantity INTEGER;
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT public.is_sales_manager() THEN
        RAISE EXCEPTION 'You are not authorized to update sales.'
            USING ERRCODE = '42501';
    END IF;

    IF p_status IS NULL
       OR p_status NOT IN ('pending', 'completed', 'cancelled') THEN
        RAISE EXCEPTION 'Select a valid sale status.'
            USING ERRCODE = '22023';
    END IF;

    SELECT *
    INTO v_sale
    FROM public.sales
    WHERE id = p_sale_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF v_sale.status = 'deleted' OR v_sale.deleted_at IS NOT NULL THEN
        RAISE EXCEPTION 'Deleted sales must be restored before updating their status.'
            USING ERRCODE = '55000';
    END IF;

    IF p_status = 'completed'
       AND NOT EXISTS (
           SELECT 1
           FROM public.sale_items
           WHERE sale_id = p_sale_id
       ) THEN
        RAISE EXCEPTION 'A sale must contain at least one line item before completion.'
            USING ERRCODE = '22023';
    END IF;

    IF v_sale.status <> p_status
       AND ((v_sale.status = 'cancelled') <> (p_status = 'cancelled')) THEN
        FOR v_item IN
            SELECT product_id, quantity
            FROM public.sale_items
            WHERE sale_id = p_sale_id
            ORDER BY product_id
        LOOP
            SELECT stock_quantity
            INTO v_stock_quantity
            FROM public.product_inventory
            WHERE product_id = v_item.product_id
            FOR UPDATE;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'Stock information for a sale item is unavailable.';
            END IF;

            IF p_status = 'cancelled' THEN
                IF v_stock_quantity::BIGINT + v_item.quantity > 2147483647 THEN
                    RAISE EXCEPTION 'Restoring the sale reservation exceeds the supported stock amount.'
                        USING ERRCODE = '22003';
                END IF;

                UPDATE public.product_inventory
                SET
                    stock_quantity = (stock_quantity::BIGINT + v_item.quantity)::INTEGER,
                    updated_at = now()
                WHERE product_id = v_item.product_id;
            ELSE
                IF v_stock_quantity < v_item.quantity THEN
                    RAISE EXCEPTION 'There is not enough stock to reopen this sale.';
                END IF;

                UPDATE public.product_inventory
                SET
                    stock_quantity = stock_quantity - v_item.quantity,
                    updated_at = now()
                WHERE product_id = v_item.product_id;
            END IF;
        END LOOP;
    END IF;

    UPDATE public.sales
    SET status = p_status
    WHERE id = p_sale_id;

    RETURN p_sale_id;
END;
$$;

REVOKE ALL ON FUNCTION public.update_sale_status_transaction(UUID, TEXT)
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_sale_status_transaction(UUID, TEXT)
    TO authenticated;

CREATE OR REPLACE FUNCTION public.soft_delete_sale(p_sale_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_sale public.sales%ROWTYPE;
    v_item RECORD;
    v_stock_quantity INTEGER;
    v_actor_id UUID := (SELECT auth.uid());
BEGIN
    IF v_actor_id IS NULL OR NOT public.is_sales_manager() THEN
        RAISE EXCEPTION 'You are not authorized to delete sales.'
            USING ERRCODE = '42501';
    END IF;

    SELECT *
    INTO v_sale
    FROM public.sales
    WHERE id = p_sale_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF v_sale.status = 'deleted' OR v_sale.deleted_at IS NOT NULL THEN
        RAISE EXCEPTION 'This sale is already deleted.'
            USING ERRCODE = '55000';
    END IF;

    IF v_sale.status <> 'cancelled' THEN
        FOR v_item IN
            SELECT product_id, quantity
            FROM public.sale_items
            WHERE sale_id = p_sale_id
            ORDER BY product_id
        LOOP
            SELECT stock_quantity
            INTO v_stock_quantity
            FROM public.product_inventory
            WHERE product_id = v_item.product_id
            FOR UPDATE;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'Stock information for a sale item is unavailable.';
            END IF;

            IF v_stock_quantity::BIGINT + v_item.quantity > 2147483647 THEN
                RAISE EXCEPTION 'Restoring the sale reservation exceeds the supported stock amount.'
                    USING ERRCODE = '22003';
            END IF;

            UPDATE public.product_inventory
            SET
                stock_quantity = (stock_quantity::BIGINT + v_item.quantity)::INTEGER,
                updated_at = now()
            WHERE product_id = v_item.product_id;
        END LOOP;
    END IF;

    UPDATE public.sales
    SET
        status = 'deleted',
        status_before_delete = v_sale.status,
        deleted_at = now(),
        deleted_by = v_actor_id
    WHERE id = p_sale_id;

    INSERT INTO public.sale_lifecycle_events (
        sale_id, action, actor_id, from_status, to_status
    )
    VALUES (p_sale_id, 'deleted', v_actor_id, v_sale.status, 'deleted');

    RETURN p_sale_id;
END;
$$;

REVOKE ALL ON FUNCTION public.soft_delete_sale(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.soft_delete_sale(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_sale(p_sale_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_sale public.sales%ROWTYPE;
    v_item RECORD;
    v_stock_quantity INTEGER;
    v_actor_id UUID := (SELECT auth.uid());
BEGIN
    IF v_actor_id IS NULL OR NOT public.is_sales_manager() THEN
        RAISE EXCEPTION 'You are not authorized to restore sales.'
            USING ERRCODE = '42501';
    END IF;

    SELECT *
    INTO v_sale
    FROM public.sales
    WHERE id = p_sale_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF v_sale.status <> 'deleted'
       OR v_sale.deleted_at IS NULL
       OR v_sale.status_before_delete IS NULL THEN
        RAISE EXCEPTION 'This sale is not deleted.'
            USING ERRCODE = '55000';
    END IF;

    IF v_sale.status_before_delete <> 'cancelled' THEN
        FOR v_item IN
            SELECT product_id, quantity
            FROM public.sale_items
            WHERE sale_id = p_sale_id
            ORDER BY product_id
        LOOP
            SELECT stock_quantity
            INTO v_stock_quantity
            FROM public.product_inventory
            WHERE product_id = v_item.product_id
            FOR UPDATE;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'Stock information for a sale item is unavailable.';
            END IF;

            IF v_stock_quantity < v_item.quantity THEN
                RAISE EXCEPTION 'There is not enough stock to restore this sale.'
                    USING ERRCODE = '23514';
            END IF;

            UPDATE public.product_inventory
            SET
                stock_quantity = stock_quantity - v_item.quantity,
                updated_at = now()
            WHERE product_id = v_item.product_id;
        END LOOP;
    END IF;

    UPDATE public.sales
    SET
        status = v_sale.status_before_delete,
        status_before_delete = NULL,
        deleted_at = NULL,
        deleted_by = NULL,
        restored_at = now(),
        restored_by = v_actor_id
    WHERE id = p_sale_id;

    INSERT INTO public.sale_lifecycle_events (
        sale_id, action, actor_id, from_status, to_status
    )
    VALUES (
        p_sale_id, 'restored', v_actor_id, 'deleted', v_sale.status_before_delete
    );

    RETURN p_sale_id;
END;
$$;

REVOKE ALL ON FUNCTION public.restore_sale(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.restore_sale(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_sale_lifecycle_events(p_sale_id UUID)
RETURNS TABLE (
    action TEXT,
    actor_id UUID,
    actor_email TEXT,
    from_status TEXT,
    to_status TEXT,
    created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT public.is_sales_manager() THEN
        RAISE EXCEPTION 'You are not authorized to view sale history.'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT
        event.action,
        event.actor_id,
        COALESCE(auth_user.email, 'Unknown user')::TEXT,
        event.from_status,
        event.to_status,
        event.created_at
    FROM public.sale_lifecycle_events AS event
    LEFT JOIN auth.users AS auth_user ON auth_user.id = event.actor_id
    WHERE event.sale_id = p_sale_id
    ORDER BY event.created_at DESC, event.id DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_sale_lifecycle_events(UUID)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_sale_lifecycle_events(UUID)
    TO authenticated;

CREATE OR REPLACE FUNCTION public.record_sale_payment(
    p_sale_id UUID,
    p_amount NUMERIC,
    p_payment_method TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_total_amount NUMERIC(12, 2);
    v_sale_status TEXT;
    v_paid_amount NUMERIC(12, 2);
    v_payment_id UUID;
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT public.is_sales_manager() THEN
        RAISE EXCEPTION 'You are not authorized to record sale payments.'
            USING ERRCODE = '42501';
    END IF;

    IF p_sale_id IS NULL
       OR p_amount IS NULL
       OR p_amount <= 0
       OR p_amount > 9999999999.99
       OR pg_catalog.scale(p_amount) > 2
       OR p_payment_method IS NULL
       OR p_payment_method NOT IN ('cash', 'bank_transfer', 'credit_card', 'paypal', 'stripe') THEN
        RAISE EXCEPTION 'Enter a valid payment amount and method.'
            USING ERRCODE = '22023';
    END IF;

    SELECT sale.total_amount, sale.status
    INTO v_total_amount, v_sale_status
    FROM public.sales AS sale
    WHERE sale.id = p_sale_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Sale not found.';
    END IF;

    IF v_sale_status = 'deleted' THEN
        RAISE EXCEPTION 'Payments cannot be recorded for deleted sales.';
    END IF;

    IF v_sale_status = 'cancelled' THEN
        RAISE EXCEPTION 'Payments cannot be recorded for cancelled sales.';
    END IF;

    SELECT COALESCE(SUM(payment.amount), 0)
    INTO v_paid_amount
    FROM public.sale_payments AS payment
    WHERE payment.sale_id = p_sale_id;

    IF p_amount > GREATEST(v_total_amount - v_paid_amount, 0) THEN
        RAISE EXCEPTION 'Payment exceeds the outstanding sale balance.';
    END IF;

    INSERT INTO public.sale_payments (
        sale_id, amount, payment_method, recorded_by
    )
    VALUES (p_sale_id, p_amount, p_payment_method, (SELECT auth.uid()))
    RETURNING id INTO v_payment_id;

    RETURN v_payment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_sale_payment(UUID, NUMERIC, TEXT)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_sale_payment(UUID, NUMERIC, TEXT)
    TO authenticated;