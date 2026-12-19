-- 0018_grant_scoped_profile_service_writes
--
-- Profil:
-- Pengguna hanya boleh mengubah nama dan nomor telepon sendiri.
--
-- Layanan:
-- Owner boleh menambah dan memperbarui informasi layanan.
-- RLS tetap menentukan bahwa hanya owner yang boleh melakukannya.
--
-- Tidak memberikan hak tulis langsung pada tabel transaksi.

-- Pengguna dapat memperbarui kolom profil yang tidak sensitif.
GRANT UPDATE (full_name, phone)
ON TABLE public.profiles
TO authenticated;

-- Owner dapat menambahkan layanan.
GRANT INSERT (name, description, unit, price, is_active)
ON TABLE public.services
TO authenticated;

-- Owner dapat mengubah informasi dan harga layanan.
GRANT UPDATE (name, description, unit, price, is_active)
ON TABLE public.services
TO authenticated;