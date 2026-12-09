CREATE TABLE IF NOT EXISTS public.sales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL
        REFERENCES public.customers(id) ON DELETE RESTRICT,
    total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0
        CHECK (total_amount >= 0),
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'completed', 'cancelled')),
    user_id UUID NOT NULL
        REFERENCES auth.users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sales
    ADD COLUMN IF NOT EXISTS transaction_number TEXT
        GENERATED ALWAYS AS (
            'SALE-' || upper(replace(id::TEXT, '-', ''))
        ) STORED,
    ADD COLUMN IF NOT EXISTS salesperson_employee_id UUID
        REFERENCES public.employees(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS sales_transaction_number_uidx
    ON public.sales(transaction_number);
CREATE INDEX IF NOT EXISTS sales_salesperson_employee_id_idx
    ON public.sales(salesperson_employee_id);

CREATE TABLE IF NOT EXISTS public.sale_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id UUID NOT NULL
        REFERENCES public.sales(id) ON DELETE CASCADE,
    product_id UUID NOT NULL
        REFERENCES public.products(id) ON DELETE RESTRICT,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
    subtotal NUMERIC(12, 2) NOT NULL
        CHECK (subtotal >= 0 AND subtotal = unit_price * quantity)
);

CREATE INDEX IF NOT EXISTS sales_customer_id_idx
    ON public.sales(customer_id);
CREATE INDEX IF NOT EXISTS sales_user_id_idx
    ON public.sales(user_id);
CREATE INDEX IF NOT EXISTS sales_created_at_idx
    ON public.sales(created_at DESC);
CREATE INDEX IF NOT EXISTS sale_items_sale_id_idx
    ON public.sale_items(sale_id);
CREATE INDEX IF NOT EXISTS sale_items_product_id_idx
    ON public.sale_items(product_id);

CREATE OR REPLACE FUNCTION public.is_sales_manager()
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
          AND profile.role::TEXT IN ('superadmin', 'admin', 'sales_rep', 'crm_agent')
    );
$$;

CREATE OR REPLACE FUNCTION public.get_salespeople(
    p_search TEXT DEFAULT NULL,
    p_employee_ids UUID[] DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    full_name TEXT,
    email TEXT
)
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT
        employee.id,
        COALESCE(
            NULLIF(
                btrim(concat_ws(' ', employee.first_name, employee.last_name)),
                ''
            ),
            NULLIF(btrim(employee.email), ''),
            'Employee'
        )::TEXT,
        employee.email
    FROM public.employees AS employee
    WHERE (SELECT auth.uid()) IS NOT NULL
      AND public.is_sales_manager()
      AND (
          (
              p_employee_ids IS NOT NULL
              AND employee.id = ANY(p_employee_ids)
              AND EXISTS (
                  SELECT 1
                  FROM public.sales AS sale
                  WHERE sale.salesperson_employee_id = employee.id
              )
          )
          OR (
              p_employee_ids IS NULL
              AND (
                  (
                      employee.status = 'active'
                      AND employee.employment_status::TEXT = 'active'
                  )
                  OR (
                      p_search IS NOT NULL
                      AND EXISTS (
                          SELECT 1
                          FROM public.sales AS sale
                          WHERE sale.salesperson_employee_id = employee.id
                      )
                  )
              )
              AND (
                  p_search IS NULL
                  OR concat_ws(
                      ' ',
                      employee.first_name,
                      employee.last_name,
                      employee.email
                  ) ILIKE '%' || left(p_search, 100) || '%'
              )
          )
      )
    ORDER BY 2, 1;
$$;

REVOKE ALL ON FUNCTION public.get_salespeople(TEXT, UUID[])
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_salespeople(TEXT, UUID[])
    TO authenticated;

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

REVOKE ALL ON FUNCTION public.is_sales_manager() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_sales_manager() TO authenticated;
REVOKE ALL ON FUNCTION public.is_product_manager() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_product_manager() TO authenticated;

CREATE OR REPLACE FUNCTION public.set_sale_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sales_set_updated_at ON public.sales;
CREATE TRIGGER sales_set_updated_at
    BEFORE UPDATE ON public.sales
    FOR EACH ROW
    EXECUTE FUNCTION public.set_sale_updated_at();

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_inventory ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.products FROM anon, authenticated;
REVOKE ALL ON public.product_inventory FROM anon, authenticated;
GRANT SELECT ON public.products TO authenticated;
GRANT SELECT ON public.product_inventory TO authenticated;

DROP POLICY IF EXISTS "Sales and product teams can view products" ON public.products;
CREATE POLICY "Sales and product teams can view products"
    ON public.products FOR SELECT
    TO authenticated
    USING (
        public.is_sales_manager()
        OR public.is_product_manager()
    );

DROP POLICY IF EXISTS "Product managers can create products" ON public.products;
DROP POLICY IF EXISTS "Product managers can update products" ON public.products;

DROP POLICY IF EXISTS "Product and sales teams can view inventory" ON public.product_inventory;
CREATE POLICY "Product and sales teams can view inventory"
    ON public.product_inventory FOR SELECT
    TO authenticated
    USING (
        public.is_sales_manager()
        OR public.is_product_manager()
    );

ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sales FROM anon, authenticated;
REVOKE ALL ON public.sale_items FROM anon, authenticated;
GRANT SELECT ON public.sales TO authenticated;
GRANT SELECT ON public.sale_items TO authenticated;

DROP POLICY IF EXISTS "Sales managers can view sales" ON public.sales;
CREATE POLICY "Sales managers can view sales"
    ON public.sales FOR SELECT
    TO authenticated
    USING (public.is_sales_manager());

DROP POLICY IF EXISTS "Sales managers can update sale statuses" ON public.sales;

DROP POLICY IF EXISTS "Sales managers can view sale items" ON public.sale_items;
CREATE POLICY "Sales managers can view sale items"
    ON public.sale_items FOR SELECT
    TO authenticated
    USING (public.is_sales_manager());

DROP FUNCTION IF EXISTS public.create_sale_transaction(UUID, JSONB);

CREATE OR REPLACE FUNCTION public.create_sale_transaction(
    p_customer_id UUID,
    p_salesperson_employee_id UUID,
    p_items JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_item JSONB;
    v_product_id UUID;
    v_quantity INTEGER;
    v_requested_price NUMERIC(12, 2);
    v_unit_price NUMERIC(12, 2);
    v_stock_quantity INTEGER;
    v_subtotal NUMERIC;
    v_total NUMERIC(12, 2) := 0;
    v_sale_id UUID;
    v_validated_items JSONB := '[]'::JSONB;
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT public.is_sales_manager() THEN
        RAISE EXCEPTION 'You are not authorized to create sales.';
    END IF;

    IF p_customer_id IS NULL THEN
        RAISE EXCEPTION 'Select an active customer.';
    END IF;

    PERFORM customer.id
    FROM public.customers AS customer
    WHERE customer.id = p_customer_id
      AND customer.status = 'active'
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Select an active customer.';
    END IF;

    IF p_salesperson_employee_id IS NULL THEN
        RAISE EXCEPTION 'Select an active salesperson.';
    END IF;

    PERFORM employee.id
    FROM public.employees AS employee
    WHERE employee.id = p_salesperson_employee_id
      AND employee.status = 'active'
      AND employee.employment_status::TEXT = 'active'
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Select an active salesperson.';
    END IF;

    IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN
        RAISE EXCEPTION 'A sale must contain between 1 and 100 line items.';
    END IF;

    IF jsonb_array_length(p_items) NOT BETWEEN 1 AND 100 THEN
        RAISE EXCEPTION 'A sale must contain between 1 and 100 line items.';
    END IF;

    FOR v_item IN
        SELECT value
        FROM jsonb_array_elements(p_items)
        ORDER BY (value ->> 'productId')::UUID
    LOOP
        IF jsonb_typeof(v_item) <> 'object'
           OR v_item ->> 'productId' IS NULL
           OR COALESCE(v_item ->> 'quantity', '') !~ '^[1-9][0-9]*$'
           OR COALESCE(v_item ->> 'unitPrice', '') !~ '^(0|[1-9][0-9]*)(\.[0-9]{1,2})?$' THEN
            RAISE EXCEPTION 'One or more sale items are invalid.';
        END IF;

        BEGIN
            v_product_id := (v_item ->> 'productId')::UUID;
            v_quantity := (v_item ->> 'quantity')::INTEGER;
            v_requested_price := (v_item ->> 'unitPrice')::NUMERIC(12, 2);
        EXCEPTION
            WHEN invalid_text_representation OR numeric_value_out_of_range THEN
                RAISE EXCEPTION 'One or more sale items are invalid.';
        END;

        SELECT product.unit_price
        INTO v_unit_price
        FROM public.products AS product
        WHERE product.id = v_product_id
          AND product.status::TEXT = 'active'
        FOR SHARE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'A selected product is no longer available.';
        END IF;

        IF v_requested_price <> v_unit_price THEN
            RAISE EXCEPTION 'A product price changed. Refresh the page and try again.';
        END IF;

        SELECT inventory.stock_quantity
        INTO v_stock_quantity
        FROM public.product_inventory AS inventory
        WHERE inventory.product_id = v_product_id
        FOR UPDATE;

        IF NOT FOUND OR v_stock_quantity < v_quantity THEN
            RAISE EXCEPTION 'Insufficient stock for a selected product.';
        END IF;

        UPDATE public.product_inventory
        SET
            stock_quantity = stock_quantity - v_quantity,
            updated_at = now()
        WHERE product_id = v_product_id;

        v_subtotal := round(v_unit_price * v_quantity, 2);
        IF v_subtotal > 9999999999.99
           OR v_total + v_subtotal > 9999999999.99 THEN
            RAISE EXCEPTION 'The sale total exceeds the supported amount.';
        END IF;
        v_total := v_total + v_subtotal;
        v_validated_items := v_validated_items || jsonb_build_array(
            jsonb_build_object(
                'product_id', v_product_id,
                'quantity', v_quantity,
                'unit_price', v_unit_price,
                'subtotal', v_subtotal
            )
        );
    END LOOP;

    INSERT INTO public.sales (
        customer_id,
        salesperson_employee_id,
        total_amount,
        user_id
    )
    VALUES (
        p_customer_id,
        p_salesperson_employee_id,
        v_total,
        (SELECT auth.uid())
    )
    RETURNING id INTO v_sale_id;

    INSERT INTO public.sale_items (
        sale_id,
        product_id,
        quantity,
        unit_price,
        subtotal
    )
    SELECT
        v_sale_id,
        item.product_id,
        item.quantity,
        item.unit_price,
        item.subtotal
    FROM jsonb_to_recordset(v_validated_items) AS item(
        product_id UUID,
        quantity INTEGER,
        unit_price NUMERIC(12, 2),
        subtotal NUMERIC(12, 2)
    );

    RETURN v_sale_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_sale_transaction(UUID, UUID, JSONB)
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_sale_transaction(UUID, UUID, JSONB)
    TO authenticated;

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
        RAISE EXCEPTION 'You are not authorized to update sales.';
    END IF;

    IF p_status IS NULL
       OR p_status NOT IN ('pending', 'completed', 'cancelled') THEN
        RAISE EXCEPTION 'Select a valid sale status.';
    END IF;

    SELECT *
    INTO v_sale
    FROM public.sales
    WHERE id = p_sale_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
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
                UPDATE public.product_inventory
                SET
                    stock_quantity = stock_quantity + v_item.quantity,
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

REVOKE ALL ON FUNCTION public.update_sale_status_transaction(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_sale_status_transaction(UUID, TEXT) TO authenticated;

CREATE TABLE IF NOT EXISTS public.sale_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id UUID NOT NULL
        REFERENCES public.sales(id) ON DELETE RESTRICT,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    payment_method TEXT NOT NULL
        CHECK (payment_method IN ('cash', 'bank_transfer', 'credit_card', 'paypal', 'stripe')),
    recorded_by UUID NOT NULL
        REFERENCES auth.users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sale_payments_sale_id_created_at_idx
    ON public.sale_payments(sale_id, created_at DESC);
CREATE INDEX IF NOT EXISTS sale_payments_recorded_by_idx
    ON public.sale_payments(recorded_by);

ALTER TABLE public.sale_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sale_payments FROM anon, authenticated;
GRANT SELECT ON public.sale_payments TO authenticated;

DROP POLICY IF EXISTS "Sales managers can view sale payments"
    ON public.sale_payments;
CREATE POLICY "Sales managers can view sale payments"
    ON public.sale_payments FOR SELECT
    TO authenticated
    USING ((SELECT public.is_sales_manager()));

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
        RAISE EXCEPTION 'You are not authorized to record sale payments.';
    END IF;

    IF p_sale_id IS NULL
       OR p_amount IS NULL
       OR p_amount <= 0
       OR p_amount > 9999999999.99
       OR pg_catalog.scale(p_amount) > 2
       OR p_payment_method IS NULL
       OR p_payment_method NOT IN ('cash', 'bank_transfer', 'credit_card', 'paypal', 'stripe') THEN
        RAISE EXCEPTION 'Enter a valid payment amount and method.';
    END IF;

    SELECT sale.total_amount, sale.status
    INTO v_total_amount, v_sale_status
    FROM public.sales AS sale
    WHERE sale.id = p_sale_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Sale not found.';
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
        sale_id,
        amount,
        payment_method,
        recorded_by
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

CREATE OR REPLACE FUNCTION public.save_sale_line_item(
    p_sale_id UUID,
    p_sale_item_id UUID,
    p_product_id UUID,
    p_quantity INTEGER
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_sale public.sales%ROWTYPE;
    v_item public.sale_items%ROWTYPE;
    v_existing_product_id UUID;
    v_existing_quantity INTEGER;
    v_inventory_product_id UUID;
    v_unit_price NUMERIC(12, 2);
    v_subtotal NUMERIC;
    v_total NUMERIC;
    v_stock_quantity INTEGER;
    v_available_stock BIGINT;
    v_line_count INTEGER;
    v_saved_item_id UUID;
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT public.is_sales_manager() THEN
        RAISE EXCEPTION 'You are not authorized to change sale line items.'
            USING ERRCODE = '42501';
    END IF;

    IF p_sale_id IS NULL
       OR p_product_id IS NULL
       OR p_quantity IS NULL
       OR p_quantity <= 0 THEN
        RAISE EXCEPTION 'Select an active product and enter a positive quantity.'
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

    IF v_sale.status <> 'pending' THEN
        RAISE EXCEPTION 'Only pending sales can be changed.'
            USING ERRCODE = '55000';
    END IF;

    IF p_sale_item_id IS NULL THEN
        SELECT count(*)
        INTO v_line_count
        FROM public.sale_items
        WHERE sale_id = p_sale_id;

        IF v_line_count >= 100 THEN
            RAISE EXCEPTION 'A sale can have no more than 100 line items.'
                USING ERRCODE = '22023';
        END IF;
    ELSE
        SELECT *
        INTO v_item
        FROM public.sale_items
        WHERE id = p_sale_item_id
          AND sale_id = p_sale_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RETURN NULL;
        END IF;

        v_existing_product_id := v_item.product_id;
        v_existing_quantity := v_item.quantity;
    END IF;

    PERFORM product.id
    FROM public.products AS product
    WHERE product.id = p_product_id
      AND product.status::TEXT = 'active'
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'The selected product is not active.'
            USING ERRCODE = '22023';
    END IF;

    SELECT price.unit_price
    INTO v_unit_price
    FROM public.get_product_prices_as_of(
        ARRAY[p_product_id],
        v_sale.created_at
    ) AS price;

    IF NOT FOUND OR v_unit_price IS NULL THEN
        RAISE EXCEPTION 'A product price for the transaction date is unavailable.'
            USING ERRCODE = '22023';
    END IF;

    FOR v_inventory_product_id IN
        SELECT DISTINCT candidate.product_id
        FROM (VALUES (p_product_id), (v_existing_product_id)) AS candidate(product_id)
        WHERE candidate.product_id IS NOT NULL
        ORDER BY candidate.product_id
    LOOP
        PERFORM 1
        FROM public.product_inventory
        WHERE product_id = v_inventory_product_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Stock information for a selected product is unavailable.'
                USING ERRCODE = '55000';
        END IF;
    END LOOP;

    IF v_existing_product_id IS NOT NULL
       AND v_existing_product_id <> p_product_id THEN
        SELECT stock_quantity
        INTO v_stock_quantity
        FROM public.product_inventory
        WHERE product_id = v_existing_product_id;

        IF v_stock_quantity::BIGINT + v_existing_quantity > 2147483647 THEN
            RAISE EXCEPTION 'Restoring the prior reservation exceeds the supported stock amount.'
                USING ERRCODE = '22003';
        END IF;

        UPDATE public.product_inventory
        SET
            stock_quantity = (stock_quantity::BIGINT + v_existing_quantity)::INTEGER,
            updated_at = now()
        WHERE product_id = v_existing_product_id;
    END IF;

    SELECT stock_quantity
    INTO v_stock_quantity
    FROM public.product_inventory
    WHERE product_id = p_product_id;

    v_available_stock := v_stock_quantity::BIGINT
        + CASE
            WHEN v_existing_product_id = p_product_id
                THEN COALESCE(v_existing_quantity, 0)::BIGINT
            ELSE 0
          END;

    IF v_available_stock < p_quantity THEN
        RAISE EXCEPTION 'Insufficient stock for the requested quantity.'
            USING ERRCODE = '23514';
    END IF;

    IF v_available_stock - p_quantity::BIGINT > 2147483647 THEN
        RAISE EXCEPTION 'The resulting stock amount exceeds the supported quantity.'
            USING ERRCODE = '22003';
    END IF;

    UPDATE public.product_inventory
    SET
        stock_quantity = (
            stock_quantity::BIGINT
            + CASE
                WHEN v_existing_product_id = p_product_id
                    THEN COALESCE(v_existing_quantity, 0)::BIGINT
                ELSE 0
              END
            - p_quantity::BIGINT
        )::INTEGER,
        updated_at = now()
    WHERE product_id = p_product_id;

    v_subtotal := round(v_unit_price * p_quantity, 2);
    IF v_subtotal > 9999999999.99 THEN
        RAISE EXCEPTION 'The sale total exceeds the supported amount.'
            USING ERRCODE = '22003';
    END IF;

    IF p_sale_item_id IS NULL THEN
        INSERT INTO public.sale_items (
            sale_id,
            product_id,
            quantity,
            unit_price,
            subtotal
        )
        VALUES (
            p_sale_id,
            p_product_id,
            p_quantity,
            v_unit_price,
            v_subtotal
        )
        RETURNING id INTO v_saved_item_id;
    ELSE
        UPDATE public.sale_items
        SET
            product_id = p_product_id,
            quantity = p_quantity,
            unit_price = v_unit_price,
            subtotal = v_subtotal
        WHERE id = p_sale_item_id
          AND sale_id = p_sale_id
        RETURNING id INTO v_saved_item_id;
    END IF;

    SELECT COALESCE(sum(subtotal), 0)
    INTO v_total
    FROM public.sale_items
    WHERE sale_id = p_sale_id;

    IF v_total > 9999999999.99 THEN
        RAISE EXCEPTION 'The sale total exceeds the supported amount.'
            USING ERRCODE = '22003';
    END IF;

    UPDATE public.sales
    SET total_amount = v_total
    WHERE id = p_sale_id;

    RETURN v_saved_item_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_sale_line_item(UUID, UUID, UUID, INTEGER)
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_sale_line_item(UUID, UUID, UUID, INTEGER)
    TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_sale_line_item(
    p_sale_id UUID,
    p_sale_item_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_sale public.sales%ROWTYPE;
    v_item public.sale_items%ROWTYPE;
    v_stock_quantity INTEGER;
    v_total NUMERIC;
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT public.is_sales_manager() THEN
        RAISE EXCEPTION 'You are not authorized to change sale line items.'
            USING ERRCODE = '42501';
    END IF;

    IF p_sale_id IS NULL OR p_sale_item_id IS NULL THEN
        RAISE EXCEPTION 'The sale and line item are required.'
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

    IF v_sale.status <> 'pending' THEN
        RAISE EXCEPTION 'Only pending sales can be changed.'
            USING ERRCODE = '55000';
    END IF;

    SELECT *
    INTO v_item
    FROM public.sale_items
    WHERE id = p_sale_item_id
      AND sale_id = p_sale_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    SELECT stock_quantity
    INTO v_stock_quantity
    FROM public.product_inventory
    WHERE product_id = v_item.product_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Stock information for a selected product is unavailable.'
            USING ERRCODE = '55000';
    END IF;

    IF v_stock_quantity::BIGINT + v_item.quantity > 2147483647 THEN
        RAISE EXCEPTION 'Restoring the reservation exceeds the supported stock amount.'
            USING ERRCODE = '22003';
    END IF;

    UPDATE public.product_inventory
    SET
        stock_quantity = (stock_quantity::BIGINT + v_item.quantity)::INTEGER,
        updated_at = now()
    WHERE product_id = v_item.product_id;

    DELETE FROM public.sale_items
    WHERE id = p_sale_item_id
      AND sale_id = p_sale_id;

    SELECT COALESCE(sum(subtotal), 0)
    INTO v_total
    FROM public.sale_items
    WHERE sale_id = p_sale_id;

    IF v_total > 9999999999.99 THEN
        RAISE EXCEPTION 'The sale total exceeds the supported amount.'
            USING ERRCODE = '22003';
    END IF;

    UPDATE public.sales
    SET total_amount = v_total
    WHERE id = p_sale_id;

    RETURN p_sale_item_id;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_sale_line_item(UUID, UUID)
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_sale_line_item(UUID, UUID)
    TO authenticated;
