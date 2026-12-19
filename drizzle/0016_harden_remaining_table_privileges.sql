-- 0016_harden_remaining_table_privileges
--
-- Tujuan:
--   Mencabut privilege tabel non-operasional dari PUBLIC, anon, dan
--   authenticated pada enam tabel aplikasi.
--
--   Migration ini tidak mencabut SELECT, INSERT, UPDATE, atau DELETE.
--   Hak CRUD aplikasi tetap mengikuti GRANT dan RLS yang dikonfigurasi
--   oleh migration lain.
--
-- Catatan cakupan:
--   REVOKE pada bagian pertama membersihkan ACL objek untuk keenam tabel
--   yang sudah ada.
--   ALTER DEFAULT PRIVILEGES di bawah hanya mengatur objek baru yang
--   dibuat oleh role postgres di schema public. Ini tidak mengubah default
--   ACL global, ACL objek yang sudah ada selain enam tabel di bawah, atau
--   default privileges milik role pembuat objek lainnya.
--
--   Tidak ada BEGIN/COMMIT eksplisit. Transaksi dikelola oleh Drizzle
--   migrator agar perubahan SQL dan pencatatan journal tetap atomik.

-- Cabut MAINTAIN dari keenam tabel aplikasi.
REVOKE MAINTAIN
ON TABLE
    public.profiles,
    public.services,
    public.orders,
    public.order_items,
    public.order_status_history,
    public.payments
FROM PUBLIC, anon, authenticated;

-- Cabut privilege struktural non-operasional dari keenam tabel,
-- termasuk tabel transaksi (bukan hanya profiles dan services).
REVOKE TRUNCATE, REFERENCES, TRIGGER
ON TABLE
    public.profiles,
    public.services,
    public.orders,
    public.order_items,
    public.order_status_history,
    public.payments
FROM PUBLIC, anon, authenticated;

-- Default ACL terbatas: objek baru yang dibuat oleh postgres di public.
-- Default ACL global dan role pembuat lain perlu dikelola terpisah jika
-- role tersebut memang digunakan untuk membuat tabel aplikasi.
ALTER DEFAULT PRIVILEGES
FOR ROLE postgres
IN SCHEMA public
REVOKE MAINTAIN
ON TABLES
FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES
FOR ROLE postgres
IN SCHEMA public
REVOKE TRUNCATE, REFERENCES, TRIGGER
ON TABLES
FROM PUBLIC, anon, authenticated;