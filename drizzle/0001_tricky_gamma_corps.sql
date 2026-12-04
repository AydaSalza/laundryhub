CREATE TYPE "public"."user_role" AS ENUM('owner', 'employee', 'customer');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('received', 'washing', 'drying', 'ironing', 'completed');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('cash', 'transfer', 'qris');--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"full_name" varchar(150) NOT NULL,
	"phone" varchar(30),
	"role" "user_role" DEFAULT 'customer' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_code" varchar(50) NOT NULL,
	"customer_id" uuid NOT NULL,
	"employee_id" uuid NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"estimated_completed_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"status" "order_status" DEFAULT 'received' NOT NULL,
	"total_amount" numeric(12, 2) DEFAULT '0.00' NOT NULL,
	"notes" varchar(1000),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_order_code_unique" UNIQUE("order_code")
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"service_name_snapshot" varchar(150) NOT NULL,
	"unit_snapshot" varchar(20) NOT NULL,
	"quantity" numeric(10, 2) NOT NULL,
	"unit_price" numeric(12, 2) NOT NULL,
	"line_total" numeric(12, 2) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_status_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"changed_by" uuid NOT NULL,
	"status" "order_status" NOT NULL,
	"note" text,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"recorded_by" uuid NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"payment_method" "payment_method" NOT NULL,
	"reference_no" varchar(100),
	"payment_date" timestamp with time zone DEFAULT now() NOT NULL,
	"notes" text
);
--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_profiles_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_employee_id_profiles_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_changed_by_profiles_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_recorded_by_profiles_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "orders_customer_id_idx" ON "orders" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "orders_employee_id_idx" ON "orders" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "orders_status_idx" ON "orders" USING btree ("status");--> statement-breakpoint
CREATE INDEX "orders_received_at_idx" ON "orders" USING btree ("received_at");--> statement-breakpoint
CREATE INDEX "order_items_order_id_idx" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_items_service_id_idx" ON "order_items" USING btree ("service_id");--> statement-breakpoint
CREATE INDEX "order_status_history_order_id_idx" ON "order_status_history" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_status_history_changed_by_idx" ON "order_status_history" USING btree ("changed_by");--> statement-breakpoint
CREATE INDEX "payments_order_id_idx" ON "payments" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "payments_recorded_by_idx" ON "payments" USING btree ("recorded_by");--> statement-breakpoint
CREATE INDEX "payments_payment_date_idx" ON "payments" USING btree ("payment_date");--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Row Level Security
-- Semua akses data aplikasi lewat Supabase client + JWT pengguna.
-- Fungsi helper SECURITY DEFINER mencegah rekursi policy pada tabel profiles.
-- ---------------------------------------------------------------------------
ALTER TABLE "services" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "order_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "order_status_history" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT role FROM public.profiles WHERE id = auth.uid() $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT COALESCE(public.current_user_role() IN ('owner', 'employee'), false) $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.can_read_order(p_order_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = p_order_id
      AND (public.is_staff() OR o.customer_id = auth.uid())
  )
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.is_staff() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.can_read_order(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.can_read_order(uuid) TO authenticated;--> statement-breakpoint

-- profiles: pengguna hanya bisa membaca profilnya sendiri; staff boleh melihat
-- profil lain (dibutuhkan untuk menampilkan nama pelanggan/karyawan).
CREATE POLICY "profiles_select" ON "profiles"
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR role IN ('owner', 'employee') OR public.is_staff());--> statement-breakpoint

CREATE POLICY "profiles_insert_self" ON "profiles"
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());--> statement-breakpoint

CREATE POLICY "profiles_update_self" ON "profiles"
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = public.current_user_role());--> statement-breakpoint

-- services: semua pengguna bisa membaca; hanya owner yang mengelola.
CREATE POLICY "services_select" ON "services"
  FOR SELECT TO authenticated USING (true);--> statement-breakpoint

CREATE POLICY "services_insert_owner" ON "services"
  FOR INSERT TO authenticated
  WITH CHECK (public.current_user_role() = 'owner');--> statement-breakpoint

CREATE POLICY "services_update_owner" ON "services"
  FOR UPDATE TO authenticated
  USING (public.current_user_role() = 'owner')
  WITH CHECK (public.current_user_role() = 'owner');--> statement-breakpoint

CREATE POLICY "services_delete_owner" ON "services"
  FOR DELETE TO authenticated
  USING (public.current_user_role() = 'owner');--> statement-breakpoint

-- orders: customer hanya melihat pesanannya sendiri; staff mengelola semua.
CREATE POLICY "orders_select" ON "orders"
  FOR SELECT TO authenticated
  USING (public.can_read_order(id));--> statement-breakpoint

CREATE POLICY "orders_insert_staff" ON "orders"
  FOR INSERT TO authenticated
  WITH CHECK (public.is_staff() AND employee_id = auth.uid());--> statement-breakpoint

CREATE POLICY "orders_update_staff" ON "orders"
  FOR UPDATE TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());--> statement-breakpoint

CREATE POLICY "orders_delete_owner" ON "orders"
  FOR DELETE TO authenticated
  USING (public.current_user_role() = 'owner');--> statement-breakpoint

CREATE POLICY "order_items_select" ON "order_items"
  FOR SELECT TO authenticated
  USING (public.can_read_order(order_id));--> statement-breakpoint

CREATE POLICY "order_items_insert_staff" ON "order_items"
  FOR INSERT TO authenticated
  WITH CHECK (public.is_staff());--> statement-breakpoint

CREATE POLICY "order_items_update_staff" ON "order_items"
  FOR UPDATE TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());--> statement-breakpoint

CREATE POLICY "order_items_delete_staff" ON "order_items"
  FOR DELETE TO authenticated
  USING (public.is_staff());--> statement-breakpoint

-- Riwayat status dan pembayaran bersifat append-only.
CREATE POLICY "order_status_history_select" ON "order_status_history"
  FOR SELECT TO authenticated
  USING (public.can_read_order(order_id));--> statement-breakpoint

CREATE POLICY "order_status_history_insert_staff" ON "order_status_history"
  FOR INSERT TO authenticated
  WITH CHECK (public.is_staff() AND changed_by = auth.uid());--> statement-breakpoint

CREATE POLICY "payments_select" ON "payments"
  FOR SELECT TO authenticated
  USING (public.can_read_order(order_id));--> statement-breakpoint

CREATE POLICY "payments_insert_staff" ON "payments"
  FOR INSERT TO authenticated
  WITH CHECK (public.is_staff() AND recorded_by = auth.uid());--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Trigger
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, role)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''),
      split_part(COALESCE(NEW.email, 'Pengguna'), '@', 1)
    ),
    NULLIF(NEW.raw_user_meta_data ->> 'phone', ''),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;--> statement-breakpoint

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;--> statement-breakpoint
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;--> statement-breakpoint

DROP TRIGGER IF EXISTS orders_set_updated_at ON public.orders;--> statement-breakpoint
CREATE TRIGGER orders_set_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();