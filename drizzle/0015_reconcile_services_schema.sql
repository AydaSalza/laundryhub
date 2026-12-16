-- 0015_reconcile_services_schema
--
-- Menyamakan tabel services hasil baseline 0000 dengan db/schema/services.js:
-- created_at harus memiliki default dan NOT NULL; price tidak boleh negatif.
-- NULL timestamp lama diisi dengan waktu penerapan migration agar perubahan
-- NOT NULL tidak menghapus baris. Nilai price existing tidak diubah.
--
-- Constraint harga dibuat NOT VALID: baris existing tidak dipindai atau
-- ditolak saat migration, sedangkan INSERT/UPDATE baru tetap harus memenuhi
-- price >= 0. Sebelum VALIDATE CONSTRAINT, periksa data pada database testing.
-- Migration ini BELUM dijalankan.

UPDATE public.services
SET created_at = now()
WHERE created_at IS NULL;

ALTER TABLE public.services
  ALTER COLUMN created_at SET DEFAULT now(),
  ALTER COLUMN created_at SET NOT NULL;

ALTER TABLE public.services
  ADD CONSTRAINT services_price_nonnegative
  CHECK (price >= 0) NOT VALID;

