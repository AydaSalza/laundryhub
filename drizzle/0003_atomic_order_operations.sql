-- Operasi pesanan yang menyentuh beberapa tabel dijalankan satu transaksi.
-- Fungsi memakai hak pemanggil sehingga RLS tetap berlaku.

CREATE OR REPLACE FUNCTION public.lh_assert_employee()
RETURNS void
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.current_user_role() <> 'employee' THEN
    RAISE EXCEPTION 'Akses ditolak' USING ERRCODE = '42501';
  END IF;
END;
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.lh_order_total(p_items jsonb)
RETURNS numeric(12, 2)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public, pg_temp
AS $$
DECLARE
  v_item jsonb;
  v_service public.services%ROWTYPE;
  v_quantity numeric(10, 2);
  v_total numeric(12, 2) := 0;
BEGIN
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Item pesanan tidak boleh kosong' USING ERRCODE = '22023';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    SELECT * INTO v_service
    FROM public.services
    WHERE id = (v_item ->> 'serviceId')::uuid AND is_active = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Layanan tidak ditemukan atau tidak aktif' USING ERRCODE = '22023';
    END IF;

    v_quantity := (v_item ->> 'quantity')::numeric(10, 2);
    IF v_quantity IS NULL OR v_quantity <= 0 THEN
      RAISE EXCEPTION 'Jumlah layanan harus lebih dari nol' USING ERRCODE = '22023';
    END IF;

    v_total := v_total + round(v_quantity * v_service.price, 2);
  END LOOP;

  RETURN v_total;
END;
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.lh_insert_order_items(p_order_id uuid, p_items jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp
AS $$
DECLARE
  v_item jsonb;
  v_service public.services%ROWTYPE;
  v_quantity numeric(10, 2);
  v_unit_price numeric(12, 2);
BEGIN
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    SELECT * INTO v_service
    FROM public.services
    WHERE id = (v_item ->> 'serviceId')::uuid AND is_active = true;

    v_quantity := (v_item ->> 'quantity')::numeric(10, 2);
    v_unit_price := round(v_service.price, 2);

    INSERT INTO public.order_items (
      order_id,
      service_id,
      service_name_snapshot,
      unit_snapshot,
      quantity,
      unit_price,
      line_total
    )
    VALUES (
      p_order_id,
      v_service.id,
      v_service.name,
      v_service.unit,
      v_quantity,
      v_unit_price,
      round(v_quantity * v_unit_price, 2)
    );
  END LOOP;
END;
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.create_order(
  p_customer_id uuid,
  p_items jsonb,
  p_estimated_completed_at timestamptz DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp
AS $$
DECLARE
  v_total numeric(12, 2);
  v_order_id uuid;
  v_order_code text;
  v_attempt integer := 0;
BEGIN
  PERFORM public.lh_assert_employee();
  v_total := public.lh_order_total(p_items);

  WHILE v_order_id IS NULL AND v_attempt < 5 LOOP
    v_order_code := 'LH-' || to_char(now() AT TIME ZONE 'UTC', 'YYYYMMDD') || '-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));

    BEGIN
      INSERT INTO public.orders (
        order_code,
        customer_id,
        employee_id,
        received_at,
        estimated_completed_at,
        status,
        total_amount,
        notes
      )
      VALUES (
        v_order_code,
        p_customer_id,
        auth.uid(),
        now(),
        p_estimated_completed_at,
        'received',
        v_total,
        nullif(btrim(p_notes), '')
      )
      RETURNING id INTO v_order_id;
    EXCEPTION WHEN unique_violation THEN
      v_attempt := v_attempt + 1;
    END;
  END LOOP;

  IF v_order_id IS NULL THEN
    RAISE EXCEPTION 'Gagal membuat kode pesanan unik' USING ERRCODE = '50001';
  END IF;

  PERFORM public.lh_insert_order_items(v_order_id, p_items);

  INSERT INTO public.order_status_history (order_id, changed_by, status, note)
  VALUES (v_order_id, auth.uid(), 'received', 'Pesanan dibuat');

  RETURN v_order_id;
END;
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.update_order_status(
  p_order_id uuid,
  p_status public.order_status,
  p_note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp
AS $$
DECLARE
  v_current public.order_status;
  v_current_index integer;
  v_next_index integer;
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

  v_current_index := array_position(
    ARRAY['received', 'washing', 'drying', 'ironing', 'completed']::public.order_status[],
    v_current
  );
  v_next_index := array_position(
    ARRAY['received', 'washing', 'drying', 'ironing', 'completed']::public.order_status[],
    p_status
  );

  IF v_next_index IS NULL OR v_next_index <> v_current_index + 1 THEN
    RAISE EXCEPTION 'Status harus berurutan' USING ERRCODE = '22023';
  END IF;

  UPDATE public.orders
  SET status = p_status,
      completed_at = CASE WHEN p_status = 'completed' THEN now() ELSE completed_at END
  WHERE id = p_order_id;

  INSERT INTO public.order_status_history (order_id, changed_by, status, note)
  VALUES (p_order_id, auth.uid(), p_status, nullif(btrim(p_note), ''));
END;
$$;--> statement-breakpoint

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
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.record_payment(
  p_order_id uuid,
  p_amount numeric(12, 2),
  p_payment_method public.payment_method,
  p_reference_no text DEFAULT NULL,
  p_payment_date timestamptz DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp
AS $$
DECLARE
  v_total numeric(12, 2);
  v_paid numeric(12, 2);
  v_remaining numeric(12, 2);
  v_payment_date timestamptz;
  v_payment_id uuid;
  v_notes text;
  v_reference_no text;
BEGIN
  PERFORM public.lh_assert_employee();

  SELECT total_amount INTO v_total
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan' USING ERRCODE = 'P0002';
  END IF;

  v_paid := COALESCE((
    SELECT sum(amount) FROM public.payments WHERE order_id = p_order_id
  ), 0);
  v_remaining := round(v_total - v_paid, 2);

  IF round(p_amount, 2) > v_remaining THEN
    RAISE EXCEPTION 'Jumlah pembayaran melebihi sisa tagihan' USING ERRCODE = '22023';
  END IF;

  v_reference_no := nullif(btrim(p_reference_no), '');
  v_notes := nullif(btrim(p_notes), '');
  v_payment_date := COALESCE(p_payment_date, now());

  INSERT INTO public.payments (
    order_id,
    recorded_by,
    amount,
    payment_method,
    reference_no,
    payment_date,
    notes
  )
  VALUES (
    p_order_id,
    auth.uid(),
    round(p_amount, 2),
    p_payment_method,
    v_reference_no,
    v_payment_date,
    v_notes
  )
  RETURNING id INTO v_payment_id;

  RETURN jsonb_build_object(
    'id', v_payment_id::text,
    'amount', round(p_amount, 2)::text,
    'payment_method', p_payment_method::text,
    'reference_no', v_reference_no,
    'payment_date', v_payment_date,
    'notes', v_notes,
    'recorded_by', auth.uid()::text,
    'remaining_after_payment', round(v_remaining - p_amount, 2)::text
  );
END;
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION public.lh_assert_employee() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.lh_order_total(jsonb) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.lh_insert_order_items(uuid, jsonb) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.create_order(uuid, jsonb, timestamptz, text) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.update_order_status(uuid, public.order_status, text) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.update_order_details(uuid, boolean, uuid, boolean, timestamptz, boolean, text, boolean, jsonb) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.record_payment(uuid, numeric, public.payment_method, text, timestamptz, text) FROM PUBLIC;--> statement-breakpoint

GRANT EXECUTE ON FUNCTION public.lh_assert_employee() TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.lh_order_total(jsonb) TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.lh_insert_order_items(uuid, jsonb) TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.create_order(uuid, jsonb, timestamptz, text) TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.update_order_status(uuid, public.order_status, text) TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.update_order_details(uuid, boolean, uuid, boolean, timestamptz, boolean, text, boolean, jsonb) TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.record_payment(uuid, numeric, public.payment_method, text, timestamptz, text) TO authenticated;
