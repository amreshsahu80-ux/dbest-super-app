ALTER TABLE public.dbest_tour_requests
  ADD COLUMN IF NOT EXISTS booking_mode text NOT NULL DEFAULT 'zero',
  ADD COLUMN IF NOT EXISTS advance_amount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'not_collected',
  ADD COLUMN IF NOT EXISTS payment_order_id text,
  ADD COLUMN IF NOT EXISTS payment_id text,
  ADD COLUMN IF NOT EXISTS invoice_number text,
  ADD COLUMN IF NOT EXISTS invoice_issued_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS dbest_tour_invoice_number_unique
  ON public.dbest_tour_requests(invoice_number) WHERE invoice_number IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS dbest_tour_payment_id_unique
  ON public.dbest_tour_requests(payment_id) WHERE payment_id IS NOT NULL;

-- Earlier tour requests collected no advance. Make their booking invoices available too.
UPDATE public.dbest_tour_requests
SET invoice_number='DTI-' || upper(id::text), invoice_issued_at=now()
WHERE invoice_number IS NULL AND booking_mode='zero'
  AND status IN ('pending_supplier_confirmation','confirmed');
