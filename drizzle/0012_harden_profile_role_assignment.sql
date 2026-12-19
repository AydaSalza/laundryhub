-- 0012_harden_profile_role_assignment
--
-- TUJUAN
--   Mencegah pengguna menaikkan role dirinya sendiri saat membuat baris profil.
--
-- MASALAH YANG DIPERBAIKI
--   profiles_insert_self hanya memeriksa `id = auth.uid()` tanpa membatasi
--   kolom role. Jika sebuah akun belum memiliki profil (mis. trigger
--   handle_new_user gagal atau profil dihapus oleh proses lain), pengguna dapat
--   menyisipkan profil sendiri dengan role 'owner' atau 'employee'.
--
-- PERILAKU SETELAH PERBAIKAN
--   - Pengguna hanya boleh membuat profil sendiri dengan role 'customer'.
--   - Trigger handle_new_user() berjalan sebagai SECURITY DEFINER (pemilik
--     fungsi), sehingga tetap dapat membuat profil customer.
--   - Pemberian role owner/employee hanya lewat Admin API di server
--     (createEmployeeByOwner) yang memakai service role, bukan JWT pengguna.
--   - profiles_update_self sudah membatasi role = current_user_role(), jadi
--     tidak dapat dipakai untuk eskalasi.
--
-- CATATAN
--   Migration ini BELUM dijalankan.

DROP POLICY IF EXISTS "profiles_insert_self" ON public.profiles;

CREATE POLICY "profiles_insert_self" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid() AND role = 'customer');
