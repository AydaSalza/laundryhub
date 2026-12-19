-- Owner bersifat read-only untuk alur pesanan.
-- Hanya employee yang boleh memuat/mengubah pesanan, item, riwayat status, dan pembayaran.

DROP POLICY IF EXISTS "orders_insert_staff" ON "orders";--> statement-breakpoint
CREATE POLICY "orders_insert_employee" ON "orders"
  FOR INSERT TO authenticated
  WITH CHECK (public.current_user_role() = 'employee' AND employee_id = auth.uid());--> statement-breakpoint

DROP POLICY IF EXISTS "orders_update_staff" ON "orders";--> statement-breakpoint
CREATE POLICY "orders_update_employee" ON "orders"
  FOR UPDATE TO authenticated
  USING (public.current_user_role() = 'employee')
  WITH CHECK (public.current_user_role() = 'employee');--> statement-breakpoint

DROP POLICY IF EXISTS "orders_delete_owner" ON "orders";--> statement-breakpoint
CREATE POLICY "orders_delete_employee" ON "orders"
  FOR DELETE TO authenticated
  USING (public.current_user_role() = 'employee');--> statement-breakpoint

DROP POLICY IF EXISTS "order_items_insert_staff" ON "order_items";--> statement-breakpoint
CREATE POLICY "order_items_insert_employee" ON "order_items"
  FOR INSERT TO authenticated
  WITH CHECK (public.current_user_role() = 'employee');--> statement-breakpoint

DROP POLICY IF EXISTS "order_items_update_staff" ON "order_items";--> statement-breakpoint
CREATE POLICY "order_items_update_employee" ON "order_items"
  FOR UPDATE TO authenticated
  USING (public.current_user_role() = 'employee')
  WITH CHECK (public.current_user_role() = 'employee');--> statement-breakpoint

DROP POLICY IF EXISTS "order_items_delete_staff" ON "order_items";--> statement-breakpoint
CREATE POLICY "order_items_delete_employee" ON "order_items"
  FOR DELETE TO authenticated
  USING (public.current_user_role() = 'employee');--> statement-breakpoint

DROP POLICY IF EXISTS "order_status_history_insert_staff" ON "order_status_history";--> statement-breakpoint
CREATE POLICY "order_status_history_insert_employee" ON "order_status_history"
  FOR INSERT TO authenticated
  WITH CHECK (public.current_user_role() = 'employee' AND changed_by = auth.uid());--> statement-breakpoint

DROP POLICY IF EXISTS "payments_insert_staff" ON "payments";--> statement-breakpoint
CREATE POLICY "payments_insert_employee" ON "payments"
  FOR INSERT TO authenticated
  WITH CHECK (public.current_user_role() = 'employee' AND recorded_by = auth.uid());--> statement-breakpoint
