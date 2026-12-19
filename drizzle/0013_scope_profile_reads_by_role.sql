-- 0013_scope_profile_reads_by_role
--
-- TUJUAN
--   Batasi pembacaan profil sesuai kebutuhan tiap role. Customer hanya dapat
--   membaca profil sendiri. Employee dapat membaca profil customer dan
--   employee yang diperlukan untuk memilih customer dan menampilkan order.
--   Owner tetap dapat membaca seluruh profil untuk administrasi employee.
--
-- DAMPAK DAN KOMPATIBILITAS
--   Kontrak Server Function tidak berubah. Employee tidak lagi dapat membaca
--   profil owner. Data yang sudah ada tidak diubah. Policy memakai helper
--   current_user_role() yang sudah SECURITY DEFINER sejak migration 0001,
--   sehingga evaluasi role tidak menyebabkan rekursi RLS pada profiles.
--
-- CATATAN
--   Migration ini disiapkan untuk review dan BELUM dijalankan.

DROP POLICY IF EXISTS "profiles_select" ON public.profiles;

CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR (SELECT public.current_user_role()) = 'owner'
    OR (
      (SELECT public.current_user_role()) = 'employee'
      AND role IN ('customer', 'employee')
    )
  );
