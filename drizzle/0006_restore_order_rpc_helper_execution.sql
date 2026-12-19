-- SECURITY INVOKER operation functions call these helpers using the caller's
-- privileges. Restore execution so status and order operations keep working.
GRANT EXECUTE ON FUNCTION public.lh_assert_employee() TO authenticated;
GRANT EXECUTE ON FUNCTION public.lh_order_total(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lh_insert_order_items(uuid, jsonb) TO authenticated;
