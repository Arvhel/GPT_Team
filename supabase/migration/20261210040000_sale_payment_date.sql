ALTER TABLE public.sale_payments
    ADD COLUMN IF NOT EXISTS payment_date DATE;

UPDATE public.sale_payments
SET payment_date = created_at::DATE
WHERE payment_date IS NULL;

ALTER TABLE public.sale_payments
    ALTER COLUMN payment_date SET DEFAULT CURRENT_DATE,
    ALTER COLUMN payment_date SET NOT NULL;

DROP FUNCTION IF EXISTS public.record_sale_payment(UUID, NUMERIC, TEXT);

CREATE OR REPLACE FUNCTION public.record_sale_payment(
    p_sale_id UUID,
    p_amount NUMERIC,
    p_payment_method TEXT,
    p_payment_date DATE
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
       OR p_payment_method NOT IN ('cash', 'bank_transfer', 'credit_card', 'paypal', 'stripe')
       OR p_payment_date IS NULL THEN
        RAISE EXCEPTION 'Enter a valid payment amount, date, and method.'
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
        sale_id, amount, payment_method, payment_date, recorded_by
    )
    VALUES (
        p_sale_id, p_amount, p_payment_method, p_payment_date, (SELECT auth.uid())
    )
    RETURNING id INTO v_payment_id;

    RETURN v_payment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_sale_payment(UUID, NUMERIC, TEXT, DATE)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_sale_payment(UUID, NUMERIC, TEXT, DATE)
    TO authenticated;

NOTIFY pgrst, 'reload schema';
