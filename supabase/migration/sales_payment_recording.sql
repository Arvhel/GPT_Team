ALTER TABLE public.sales
    ADD COLUMN IF NOT EXISTS paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'unpaid';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_constraint
        WHERE conrelid = 'public.sales'::REGCLASS
          AND conname = 'sales_paid_amount_check'
    ) THEN
        ALTER TABLE public.sales
            ADD CONSTRAINT sales_paid_amount_check
            CHECK (paid_amount >= 0 AND paid_amount <= total_amount);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_constraint
        WHERE conrelid = 'public.sales'::REGCLASS
          AND conname = 'sales_payment_status_check'
    ) THEN
        ALTER TABLE public.sales
            ADD CONSTRAINT sales_payment_status_check
            CHECK (payment_status IN ('unpaid', 'partially_paid', 'paid'));
    END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.sale_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id UUID NOT NULL
        REFERENCES public.sales(id) ON DELETE CASCADE,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    payment_date DATE NOT NULL,
    payment_method TEXT
        CHECK (
            payment_method IS NULL
            OR payment_method IN (
                'credit_card',
                'bank_transfer',
                'cash',
                'paypal',
                'stripe'
            )
        ),
    reference TEXT CHECK (reference IS NULL OR char_length(reference) <= 200),
    recorded_by UUID NOT NULL
        REFERENCES auth.users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sale_payments_sale_date_idx
    ON public.sale_payments(sale_id, payment_date, created_at);

ALTER TABLE public.sale_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sale_payments FROM anon, authenticated;
GRANT SELECT ON public.sale_payments TO authenticated;

DROP POLICY IF EXISTS "Sales managers can view sale payments"
    ON public.sale_payments;
CREATE POLICY "Sales managers can view sale payments"
    ON public.sale_payments FOR SELECT
    TO authenticated
    USING (public.is_sales_manager());

CREATE OR REPLACE FUNCTION public.record_sale_payment(
    p_sale_id UUID,
    p_amount NUMERIC,
    p_payment_date DATE,
    p_payment_method TEXT,
    p_reference TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_sale public.sales%ROWTYPE;
    v_new_paid_amount NUMERIC(12, 2);
    v_payment_id UUID;
BEGIN
    IF (SELECT auth.uid()) IS NULL OR NOT public.is_sales_manager() THEN
        RAISE EXCEPTION 'You are not authorized to record sale payments.';
    END IF;

    IF p_sale_id IS NULL THEN
        RAISE EXCEPTION 'A valid sales transaction is required.';
    END IF;

    IF p_amount IS NULL
       OR p_amount <= 0
       OR p_amount > 9999999999.99
       OR p_amount <> round(p_amount, 2) THEN
        RAISE EXCEPTION 'Enter a valid payment amount greater than zero.';
    END IF;

    IF p_payment_date IS NULL THEN
        RAISE EXCEPTION 'A valid payment date is required.';
    END IF;

    IF p_payment_method IS NOT NULL
       AND p_payment_method NOT IN (
           'credit_card',
           'bank_transfer',
           'cash',
           'paypal',
           'stripe'
       ) THEN
        RAISE EXCEPTION 'Choose a valid payment method.';
    END IF;

    IF p_reference IS NOT NULL
       AND char_length(btrim(p_reference)) > 200 THEN
        RAISE EXCEPTION 'Payment reference must be 200 characters or fewer.';
    END IF;

    SELECT *
    INTO v_sale
    FROM public.sales
    WHERE id = p_sale_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Sales transaction not found.';
    END IF;

    IF v_sale.status = 'cancelled' THEN
        RAISE EXCEPTION 'Payments cannot be recorded for a cancelled sale.';
    END IF;

    IF p_amount > v_sale.total_amount - v_sale.paid_amount THEN
        RAISE EXCEPTION 'Payment amount exceeds the remaining outstanding balance.';
    END IF;

    v_new_paid_amount := v_sale.paid_amount + p_amount;

    INSERT INTO public.sale_payments (
        sale_id,
        amount,
        payment_date,
        payment_method,
        reference,
        recorded_by
    )
    VALUES (
        p_sale_id,
        p_amount,
        p_payment_date,
        p_payment_method,
        NULLIF(btrim(p_reference), ''),
        (SELECT auth.uid())
    )
    RETURNING id INTO v_payment_id;

    UPDATE public.sales
    SET
        paid_amount = v_new_paid_amount,
        payment_status = CASE
            WHEN v_new_paid_amount = v_sale.total_amount THEN 'paid'
            ELSE 'partially_paid'
        END
    WHERE id = p_sale_id;

    RETURN v_payment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_sale_payment(UUID, NUMERIC, DATE, TEXT, TEXT)
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_sale_payment(UUID, NUMERIC, DATE, TEXT, TEXT)
    TO authenticated;
