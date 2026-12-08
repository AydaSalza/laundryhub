-- A recorded payment makes the order total financially significant.
-- Prevent item changes from changing the amount due after payment exists.
CREATE OR REPLACE FUNCTION public.update_order_details(
  p_order_id uuid,
  p_set_customer boolean,
  p_customer_id uuid DEFAULT NULL,
  p_set_estimated boolean DEFAULT false,
  p_estimated_completed_at timestamptz DEFAULT NULL,
  p_set_notes boolean DEFAULT false,
  p_notes text DEFAULT NULL,
  p_set_items boolean DEFAULT false,
  p_items jsonb DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp
AS $$
DECLARE
  v_current public.order_status;
  v_total numeric(12, 2);
BEGIN
  PERFORM public.lh_assert_employee();

  SELECT status INTO v_current
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan' USING ERRCODE = 'P0002';
  END IF;

  IF v_current = 'completed' THEN
    RAISE EXCEPTION 'Pesanan yang sudah selesai tidak dapat diubah' USING ERRCODE = '22023';
  END IF;

  IF p_set_items AND EXISTS (
    SELECT 1 FROM public.payments WHERE order_id = p_order_id
  ) THEN
    RAISE EXCEPTION 'Pesanan dengan pembayaran tidak dapat mengubah layanan' USING ERRCODE = '22023';
  END IF;

  IF p_set_customer AND NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_customer_id AND role = 'customer'
  ) THEN
    RAISE EXCEPTION 'Pelanggan tidak ditemukan' USING ERRCODE = '22023';
  END IF;

  IF p_set_items THEN
    v_total := public.lh_order_total(p_items);
  END IF;

  UPDATE public.orders
  SET customer_id = CASE WHEN p_set_customer THEN p_customer_id ELSE customer_id END,
      estimated_completed_at = CASE WHEN p_set_estimated THEN p_estimated_completed_at ELSE estimated_completed_at END,
      notes = CASE WHEN p_set_notes THEN nullif(btrim(p_notes), '') ELSE notes END,
      total_amount = CASE WHEN p_set_items THEN v_total ELSE total_amount END
  WHERE id = p_order_id;

  IF p_set_items THEN
    DELETE FROM public.order_items WHERE order_id = p_order_id;
    PERFORM public.lh_insert_order_items(p_order_id, p_items);
  END IF;
END;
$$;
