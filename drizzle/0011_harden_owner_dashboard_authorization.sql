-- 0011_harden_owner_dashboard_authorization
--
-- TUJUAN
--   1. Menutup celah NULL pada pemeriksaan role dashboard owner.
--   2. Membatasi jumlah baris yang dapat diminta lewat search_orders_page()
--      agar satu panggilan tidak dapat menarik seluruh tabel.
--
-- MASALAH YANG DIPERBAIKI
--   get_owner_dashboard_data() adalah SECURITY DEFINER (RLS dilewati) dan
--   memakai `current_user_role() <> 'owner'`. Bila pengguna tidak punya profil,
--   current_user_role() mengembalikan NULL sehingga ekspresi bernilai NULL dan
--   blok RAISE tidak dijalankan. Akibatnya sesi tanpa profil tetap menerima
--   seluruh data dashboard.
--
--   search_orders_page() memakai `LIMIT COALESCE(p_limit, 2147483647)`.
--   Pemanggil yang mengirim p_limit NULL dapat meminta seluruh hasil sekaligus.
--
-- KOMPATIBILITAS
--   Bentuk respons kedua RPC tidak berubah. Frontend selalu mengirim p_limit
--   untuk mode paginated; mode non-paginated di server function kini mengambil
--   per batch (p_limit=200) sampai total terpenuhi.
--
-- CATATAN
--   Migration ini BELUM dijalankan.

-- ---------------------------------------------------------------------------
-- 1. Dashboard owner: tolak sesi tanpa user/profil dan role selain owner.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_owner_dashboard_data()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_start_ts timestamptz := ((now() AT TIME ZONE 'Asia/Jakarta')::date - 6)::timestamp AT TIME ZONE 'Asia/Jakarta';
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR public.current_user_role() IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Akses ditolak' USING ERRCODE = '42501';
  END IF;

  WITH paid_per_order AS (
    SELECT
      p.order_id,
      COALESCE(SUM(p.amount), 0)::numeric(12, 2) AS paid
    FROM public.payments p
    GROUP BY p.order_id
  ),
  order_agg AS (
    SELECT
      COUNT(*)::int AS total_orders,
      COUNT(*) FILTER (WHERE o.status = 'completed')::int AS completed_orders,
      COUNT(*) FILTER (WHERE o.status <> 'completed')::int AS in_progress_orders,
      COALESCE(SUM(GREATEST(0, o.total_amount - COALESCE(pp.paid, 0))), 0)::numeric(12, 2) AS receivable,
      COUNT(*) FILTER (WHERE COALESCE(pp.paid, 0) < o.total_amount)::int AS unpaid_orders
    FROM public.orders o
    LEFT JOIN paid_per_order pp ON pp.order_id = o.id
  ),
  payment_agg AS (
    SELECT COALESCE(SUM(amount), 0)::numeric(12, 2) AS revenue
    FROM public.payments
  ),
  service_agg AS (
    SELECT COUNT(*) FILTER (WHERE is_active)::int AS active_services
    FROM public.services
  ),
  status_counts AS (
    SELECT
      s.status,
      COALESCE(c.cnt, 0)::int AS count
    FROM unnest(ARRAY['received', 'washing', 'drying', 'ironing', 'completed']) WITH ORDINALITY AS s(status, ord)
    LEFT JOIN (
      SELECT status::text AS status, COUNT(*)::int AS cnt
      FROM public.orders
      GROUP BY status
    ) c ON c.status = s.status
    ORDER BY s.ord
  ),
  top_services AS (
    SELECT
      oi.service_name_snapshot AS "serviceName",
      round(COALESCE(SUM(oi.quantity), 0), 2) AS quantity,
      round(COALESCE(SUM(oi.line_total), 0), 2) AS revenue
    FROM public.order_items oi
    GROUP BY oi.service_name_snapshot
    ORDER BY revenue DESC, oi.service_name_snapshot ASC
    LIMIT 5
  ),
  days AS (
    SELECT gs::date AS day
    FROM generate_series(v_today - 6, v_today, interval '1 day') AS gs
  ),
  daily_orders_agg AS (
    SELECT
      (o.received_at AT TIME ZONE 'Asia/Jakarta')::date AS day,
      COUNT(*)::int AS count
    FROM public.orders o
    WHERE o.received_at >= v_start_ts
      AND (o.received_at AT TIME ZONE 'Asia/Jakarta')::date <= v_today
    GROUP BY 1
  ),
  daily_revenue_agg AS (
    SELECT
      (p.payment_date AT TIME ZONE 'Asia/Jakarta')::date AS day,
      COALESCE(SUM(p.amount), 0)::numeric(12, 2) AS amount
    FROM public.payments p
    WHERE p.payment_date >= v_start_ts
      AND (p.payment_date AT TIME ZONE 'Asia/Jakarta')::date <= v_today
    GROUP BY 1
  ),
  recent_orders_rows AS (
    SELECT
      o.id,
      o.order_code AS "orderCode",
      o.status::text AS status,
      o.total_amount AS "totalAmount",
      o.received_at AS "receivedAt",
      CASE
        WHEN COALESCE(pp.paid, 0) <= 0 THEN 'unpaid'
        WHEN COALESCE(pp.paid, 0) >= o.total_amount THEN 'paid'
        ELSE 'partial'
      END AS "paymentStatus"
    FROM public.orders o
    LEFT JOIN paid_per_order pp ON pp.order_id = o.id
    ORDER BY o.received_at DESC, o.id ASC
    LIMIT 5
  )
  SELECT jsonb_build_object(
    'summary', jsonb_build_object(
      'totalOrders', (SELECT total_orders FROM order_agg),
      'completedOrders', (SELECT completed_orders FROM order_agg),
      'inProgressOrders', (SELECT in_progress_orders FROM order_agg),
      'revenue', (SELECT revenue FROM payment_agg),
      'receivable', (SELECT receivable FROM order_agg),
      'unpaidOrders', (SELECT unpaid_orders FROM order_agg),
      'activeServices', (SELECT active_services FROM service_agg)
    ),
    'ordersByStatus', COALESCE((SELECT jsonb_agg(jsonb_build_object('status', status, 'count', count)) FROM status_counts), '[]'::jsonb),
    'topServices', COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM top_services t), '[]'::jsonb),
    'dailyRevenue', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'date', to_char(d.day, 'YYYY-MM-DD'),
        'amount', COALESCE(dr.amount, 0)
      ) ORDER BY d.day)
      FROM days d
      LEFT JOIN daily_revenue_agg dr ON dr.day = d.day
    ), '[]'::jsonb),
    'dailyOrders', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'date', to_char(d.day, 'YYYY-MM-DD'),
        'count', COALESCE(do_agg.count, 0)
      ) ORDER BY d.day)
      FROM days d
      LEFT JOIN daily_orders_agg do_agg ON do_agg.day = d.day
    ), '[]'::jsonb),
    'recentOrders', COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM recent_orders_rows r), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. Pencarian pesanan: batasi ukuran halaman di sisi database.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.search_orders_page(
  p_status public.order_status DEFAULT NULL,
  p_status_group text DEFAULT NULL,
  p_customer_id uuid DEFAULT NULL,
  p_from_ts timestamptz DEFAULT NULL,
  p_to_ts timestamptz DEFAULT NULL,
  p_search text DEFAULT NULL,
  p_limit integer DEFAULT NULL,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_is_staff boolean := public.is_staff();
  v_search text := nullif(btrim(p_search), '');
  v_pattern text;
  v_total integer;
  v_items jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Akses ditolak' USING ERRCODE = '42501';
  END IF;

  IF p_status_group IS NOT NULL AND p_status_group NOT IN ('in_progress', 'completed') THEN
    RAISE EXCEPTION 'Filter status tidak valid' USING ERRCODE = '22023';
  END IF;

  IF v_search IS NOT NULL THEN
    v_pattern := '%' || replace(replace(replace(v_search, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  END IF;

  WITH filtered AS (
    SELECT
      o.id,
      o.order_code,
      o.customer_id,
      c.full_name AS customer_name,
      o.employee_id,
      CASE WHEN v_is_staff THEN e.full_name ELSE NULL END AS employee_name,
      o.received_at,
      o.estimated_completed_at,
      o.completed_at,
      o.status,
      o.total_amount,
      o.notes,
      o.created_at,
      o.updated_at
    FROM public.orders o
    LEFT JOIN public.profiles c ON c.id = o.customer_id
    LEFT JOIN public.profiles e ON v_is_staff AND e.id = o.employee_id
    WHERE (v_is_staff OR o.customer_id = v_uid)
      AND (p_status IS NULL OR o.status = p_status)
      AND (
        p_status_group IS NULL
        OR (p_status_group = 'in_progress' AND o.status <> 'completed')
        OR (p_status_group = 'completed' AND o.status = 'completed')
      )
      AND (p_customer_id IS NULL OR o.customer_id = p_customer_id)
      AND (p_from_ts IS NULL OR o.received_at >= p_from_ts)
      AND (p_to_ts IS NULL OR o.received_at <= p_to_ts)
      AND (
        v_pattern IS NULL
        OR o.order_code ILIKE v_pattern ESCAPE '\'
        OR COALESCE(c.full_name, '') ILIKE v_pattern ESCAPE '\'
        OR COALESCE(c.phone, '') ILIKE v_pattern ESCAPE '\'
      )
  ),
  counted AS (
    SELECT COUNT(*)::int AS total FROM filtered
  ),
  paged AS (
    SELECT *
    FROM filtered
    ORDER BY received_at DESC, id ASC
    -- Batas keras 200 baris per panggilan (bukan lagi 2147483647).
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 200), 1), 200)
    OFFSET GREATEST(0, COALESCE(p_offset, 0))
  ),
  paid_map AS (
    SELECT
      p.order_id,
      COALESCE(SUM(p.amount), 0)::numeric(12, 2) AS paid_amount
    FROM public.payments p
    WHERE p.order_id IN (SELECT id FROM paged)
    GROUP BY p.order_id
  ),
  assembled AS (
    SELECT
      pg.id,
      pg.order_code AS "orderCode",
      pg.customer_id AS "customerId",
      pg.customer_name AS "customerName",
      pg.employee_id AS "employeeId",
      pg.employee_name AS "employeeName",
      pg.received_at AS "receivedAt",
      pg.estimated_completed_at AS "estimatedCompletedAt",
      pg.completed_at AS "completedAt",
      pg.status::text AS status,
      pg.total_amount AS "totalAmount",
      pg.notes,
      pg.created_at AS "createdAt",
      pg.updated_at AS "updatedAt",
      COALESCE(pm.paid_amount, 0) AS "paidAmount",
      CASE
        WHEN COALESCE(pm.paid_amount, 0) <= 0 THEN 'unpaid'
        WHEN COALESCE(pm.paid_amount, 0) >= pg.total_amount THEN 'paid'
        ELSE 'partial'
      END AS "paymentStatus"
    FROM paged pg
    LEFT JOIN paid_map pm ON pm.order_id = pg.id
    ORDER BY pg.received_at DESC, pg.id ASC
  )
  SELECT
    (SELECT total FROM counted),
    COALESCE((SELECT jsonb_agg(to_jsonb(a)) FROM assembled a), '[]'::jsonb)
  INTO v_total, v_items;

  RETURN jsonb_build_object(
    'total', COALESCE(v_total, 0),
    'items', COALESCE(v_items, '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_owner_dashboard_data() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.search_orders_page(public.order_status, text, uuid, timestamptz, timestamptz, text, integer, integer) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_owner_dashboard_data() TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_orders_page(public.order_status, text, uuid, timestamptz, timestamptz, text, integer, integer) TO authenticated;
