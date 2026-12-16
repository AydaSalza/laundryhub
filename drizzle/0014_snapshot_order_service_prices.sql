-- 0014_snapshot_order_service_prices
--
-- TUJUAN
--   Hitung total dan simpan order_items dari satu snapshot layanan yang sama.
--   Sebelumnya lh_order_total() dan lh_insert_order_items() membaca harga
--   layanan dalam statement terpisah, sehingga perubahan harga bersamaan
--   dapat membuat orders.total_amount berbeda dari jumlah line_total.
--
-- DESAIN
--   lh_prepare_order_items() membaca seluruh layanan dalam satu statement
--   MVCC snapshot, lalu mengembalikan harga/nama/unit/quantity/line_total
--   beserta total hasil penjumlahan line_total tersebut. RPC bisnis memakai
--   payload yang sama untuk menyimpan total dan item. Tidak ada row lock
--   layanan, sehingga urutan item lintas order tidak menimbulkan deadlock.
--   Perubahan harga setelah statement snapshot berlaku untuk transaksi baru.
--
--   Semua perubahan order tetap berada di satu transaksi PostgreSQL. Bila
--   validasi atau insert gagal, seluruh statement RPC dibatalkan.
--
-- KOMPATIBILITAS
--   Signature RPC publik tidak berubah. Helper lama dipertahankan; helper
--   internal baru tidak diberikan EXECUTE ke role API.
--   Migration ini BELUM dijalankan.

CREATE OR REPLACE FUNCTION public.lh_prepare_order_items(p_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path = public, pg_temp
AS $$
DECLARE
  v_item jsonb;
  v_quantity numeric;
  v_count integer;
  v_snapshot jsonb;
  v_total numeric(12, 2);
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'Item pesanan harus berupa array' USING ERRCODE = '22023';
  END IF;

  IF jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Item pesanan tidak boleh kosong' USING ERRCODE = '22023';
  END IF;

  IF jsonb_array_length(p_items) > 100 THEN
    RAISE EXCEPTION 'Jumlah item pesanan terlalu banyak' USING ERRCODE = '22023';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    v_quantity := (v_item ->> 'quantity')::numeric;
    IF v_quantity IS NULL OR v_quantity <= 0 OR v_quantity > 100000 THEN
      RAISE EXCEPTION 'Jumlah layanan harus lebih dari nol' USING ERRCODE = '22023';
    END IF;
    IF v_quantity <> round(v_quantity, 2) THEN
      RAISE EXCEPTION 'Jumlah layanan maksimal dua desimal' USING ERRCODE = '22023';
    END IF;
  END LOOP;

  -- Seluruh service lookup untuk satu order dijalankan dalam satu SQL
  -- statement, sehingga harga yang dibaca konsisten pada snapshot MVCC itu.
  WITH requested AS (
    SELECT
      ord,
      (value ->> 'serviceId')::uuid AS service_id,
      (value ->> 'quantity')::numeric AS quantity
    FROM jsonb_array_elements(p_items) WITH ORDINALITY AS input(value, ord)
  ), service_snapshot AS MATERIALIZED (
    SELECT
      r.ord,
      s.id AS service_id,
      s.name AS service_name,
      s.unit,
      r.quantity,
      round(s.price, 2)::numeric(12, 2) AS unit_price
    FROM requested r
    JOIN public.services s ON s.id = r.service_id AND s.is_active = true
  ), snap AS (
    SELECT
      ord,
      service_id,
      service_name,
      unit,
      quantity,
      unit_price,
      round(quantity * unit_price, 2)::numeric(12, 2) AS line_total
    FROM service_snapshot
  )
  SELECT
    count(*)::integer,
    COALESCE(
      jsonb_agg(jsonb_build_object(
        'serviceId', service_id,
        'serviceName', service_name,
        'unit', unit,
        'quantity', quantity,
        'unitPrice', unit_price,
        'lineTotal', line_total
      ) ORDER BY ord),
      '[]'::jsonb
    ),
    COALESCE(sum(line_total), 0)::numeric(12, 2)
  INTO v_count, v_snapshot, v_total
  FROM snap;

  IF v_count <> jsonb_array_length(p_items) THEN
    RAISE EXCEPTION 'Layanan tidak ditemukan atau tidak aktif' USING ERRCODE = '22023';
  END IF;

  RETURN jsonb_build_object('items', v_snapshot, 'total', v_total);
END;
$$;

CREATE OR REPLACE FUNCTION public.lh_order_total(p_items jsonb)
RETURNS numeric(12, 2)
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path = public, pg_temp
AS $$
DECLARE
  v_snapshot jsonb;
BEGIN
  v_snapshot := public.lh_prepare_order_items(p_items);
  RETURN (v_snapshot ->> 'total')::numeric(12, 2);
END;
$$;

CREATE OR REPLACE FUNCTION public.lh_insert_order_items(p_order_id uuid, p_items jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp
AS $$
DECLARE
  v_item jsonb;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items -> 'items') <> 'array' THEN
    RAISE EXCEPTION 'Snapshot item pesanan tidak valid' USING ERRCODE = '22023';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items -> 'items') LOOP
    INSERT INTO public.order_items (
      order_id, service_id, service_name_snapshot, unit_snapshot,
      quantity, unit_price, line_total
    )
    VALUES (
      p_order_id,
      (v_item ->> 'serviceId')::uuid,
      v_item ->> 'serviceName',
      v_item ->> 'unit',
      (v_item ->> 'quantity')::numeric(10, 2),
      (v_item ->> 'unitPrice')::numeric(12, 2),
      (v_item ->> 'lineTotal')::numeric(12, 2)
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_order(
  p_customer_id uuid,
  p_items jsonb,
  p_estimated_completed_at timestamptz DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE
  v_snapshot jsonb;
  v_total numeric(12, 2);
  v_order_id uuid;
  v_order_code text;
  v_attempt integer := 0;
BEGIN
  PERFORM public.lh_assert_employee();

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_customer_id AND role = 'customer'
  ) THEN
    RAISE EXCEPTION 'Pelanggan tidak ditemukan' USING ERRCODE = '22023';
  END IF;

  v_snapshot := public.lh_prepare_order_items(p_items);
  v_total := (v_snapshot ->> 'total')::numeric(12, 2);

  WHILE v_order_id IS NULL AND v_attempt < 5 LOOP
    v_order_code := 'LH-' || to_char(now() AT TIME ZONE 'UTC', 'YYYYMMDD') || '-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));

    BEGIN
      INSERT INTO public.orders (
        order_code, customer_id, employee_id, received_at,
        estimated_completed_at, status, total_amount, notes
      )
      VALUES (
        v_order_code, p_customer_id, auth.uid(), now(),
        p_estimated_completed_at, 'received', v_total, nullif(btrim(p_notes), '')
      )
      RETURNING id INTO v_order_id;
    EXCEPTION WHEN unique_violation THEN
      v_attempt := v_attempt + 1;
    END;
  END LOOP;

  IF v_order_id IS NULL THEN
    RAISE EXCEPTION 'Gagal membuat kode pesanan unik' USING ERRCODE = '50001';
  END IF;

  PERFORM public.lh_insert_order_items(v_order_id, v_snapshot);

  INSERT INTO public.order_status_history (order_id, changed_by, status, note)
  VALUES (v_order_id, auth.uid(), 'received', 'Pesanan dibuat');

  RETURN v_order_id;
END;
$$;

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
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE
  v_current public.order_status;
  v_customer_id uuid;
  v_snapshot jsonb;
  v_total numeric(12, 2);
BEGIN
  PERFORM public.lh_assert_employee();

  SELECT status, customer_id INTO v_current, v_customer_id
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan' USING ERRCODE = 'P0002';
  END IF;

  IF v_current = 'completed' THEN
    RAISE EXCEPTION 'Pesanan yang sudah selesai tidak dapat diubah' USING ERRCODE = '22023';
  END IF;

  IF p_set_customer
     AND p_customer_id IS DISTINCT FROM v_customer_id
     AND EXISTS (SELECT 1 FROM public.payments WHERE order_id = p_order_id) THEN
    RAISE EXCEPTION 'Pesanan dengan pembayaran tidak dapat mengganti pelanggan' USING ERRCODE = '22023';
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
    v_snapshot := public.lh_prepare_order_items(p_items);
    v_total := (v_snapshot ->> 'total')::numeric(12, 2);
  END IF;

  UPDATE public.orders
  SET customer_id = CASE WHEN p_set_customer THEN p_customer_id ELSE customer_id END,
      estimated_completed_at = CASE WHEN p_set_estimated THEN p_estimated_completed_at ELSE estimated_completed_at END,
      notes = CASE WHEN p_set_notes THEN nullif(btrim(p_notes), '') ELSE notes END,
      total_amount = CASE WHEN p_set_items THEN v_total ELSE total_amount END
  WHERE id = p_order_id;

  IF p_set_items THEN
    DELETE FROM public.order_items WHERE order_id = p_order_id;
    PERFORM public.lh_insert_order_items(p_order_id, v_snapshot);
  END IF;
END;
$$;

-- Helper baru hanya dipanggil dari RPC SECURITY DEFINER. Helper insert dan
-- total sudah memiliki kebijakan EXECUTE dari migration 0010; tegaskan ulang
-- bahwa helper snapshot tidak tersedia melalui Supabase Data API.
REVOKE ALL ON FUNCTION public.lh_prepare_order_items(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lh_order_total(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lh_insert_order_items(uuid, jsonb) FROM PUBLIC, anon, authenticated;

