-- 0019_validate_existing_constraints
--
-- Memvalidasi constraint yang sebelumnya ditambahkan dengan NOT VALID.
-- Migration ini tidak mengubah nilai data, tetapi PostgreSQL akan memindai
-- seluruh baris pada kedua tabel. Jadwalkan saat beban database rendah.
--
-- Prasyarat: payments_amount_positive dan services_price_nonnegative harus
-- sudah ada dan berstatus NOT VALID. Verifikasi kondisi ini pada database
-- target sebelum menjalankan migration.

ALTER TABLE public.payments
    VALIDATE CONSTRAINT payments_amount_positive;

ALTER TABLE public.services
    VALIDATE CONSTRAINT services_price_nonnegative;
