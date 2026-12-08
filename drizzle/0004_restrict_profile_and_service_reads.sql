-- Customers may read only their own profile and active services.
-- Staff retain access to customer/staff records needed for order operations.
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;--> statement-breakpoint
CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_staff());--> statement-breakpoint

DROP POLICY IF EXISTS "services_select" ON public.services;--> statement-breakpoint
CREATE POLICY "services_select" ON public.services
  FOR SELECT TO authenticated
  USING (is_active OR public.current_user_role() = 'owner');
