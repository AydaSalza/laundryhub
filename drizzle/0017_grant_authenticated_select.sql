-- 0017_grant_authenticated_select
--
-- Tujuan:
-- Memberikan hak SELECT kepada authenticated agar Server Functions
-- dapat membaca data melalui JWT pengguna.
--
-- Pembatasan akses baris tetap dilakukan oleh RLS.
-- Tidak memberikan akses SELECT kepada anon.
-- Tidak memberikan privilege INSERT, UPDATE, atau DELETE.

GRANT SELECT ON TABLE
    public.profiles,
    public.services,
    public.orders,
    public.order_items,
    public.order_status_history,
    public.payments
TO authenticated;