-- 0020_single_owner_and_oauth_profile
--
-- TUJUAN
--   1. Memastikan aplikasi hanya memiliki satu profil owner.
--   2. Membuat profil baru dari metadata OAuth Google tetap aman dan rapi.
--
-- KEAMANAN
--   - Trigger tetap selalu menetapkan role 'customer'. Role owner hanya
--     diberikan lewat Admin API pada alur bootstrap owner di server.
--   - Unique partial index mencegah dua owner terbentuk bersamaan, termasuk
--     jika dua permintaan registrasi owner masuk hampir bersamaan.
--
-- PRASYARAT SEBELUM DEPLOY
--   Jalankan pemeriksaan berikut pada database target:
--
--     SELECT count(*) FROM public.profiles WHERE role = 'owner';
--
--   Hasil harus 0 atau 1. Jika lebih dari 1, selesaikan data owner terlebih
--   dahulu. Migration ini akan gagal jika ada lebih dari satu owner.
--
-- CATATAN
--   Migration ini BELUM dijalankan.

CREATE UNIQUE INDEX IF NOT EXISTS profiles_single_owner_idx
  ON public.profiles (role)
  WHERE role = 'owner';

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
      NULLIF(NEW.raw_user_meta_data ->> 'name', ''),
      split_part(COALESCE(NEW.email, 'Pengguna'), '@', 1)
    ),
    NULLIF(NEW.raw_user_meta_data ->> 'phone', ''),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
