-- Perbaikan ledger Hermes yang sudah terpasang pada database spbu.
-- kualitas_minyak_id dibuat sebagai character tanpa panjang (= character(1)).
-- Samakan dengan ID formulir aplikasi: character(36).
-- Jalankan dengan psql -v ON_ERROR_STOP=1; boleh dijalankan ulang.
-- Tidak membuat ledger, mengubah persetujuan/status, atau mengirim laporan.
-- Perbaiki juga deklarasi CREATE TABLE pada helper Hermes menjadi character(36).

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

LOCK TABLE public.kualitas_minyak_laporan_pengiriman IN ACCESS EXCLUSIVE MODE;

DO $perbaikan$
DECLARE
    tipe oid;
    panjang integer;
BEGIN
    SELECT a.atttypid, a.atttypmod - 4
    INTO tipe, panjang
    FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.kualitas_minyak_laporan_pengiriman'::regclass
      AND a.attname = 'kualitas_minyak_id'
      AND a.attnum > 0 AND NOT a.attisdropped;

    IF NOT FOUND OR tipe <> 'pg_catalog.bpchar'::regtype
        OR panjang NOT IN (1, 36) THEN
        RAISE EXCEPTION 'Skema ledger berbeda dari diagnosis character(1)/character(36); transaksi dibatalkan.';
    END IF;

    IF panjang = 1 THEN
        ALTER TABLE public.kualitas_minyak_laporan_pengiriman
            ALTER COLUMN kualitas_minyak_id TYPE character(36);
    END IF;
END;
$perbaikan$;

COMMIT;

SELECT table_schema, table_name, column_name, data_type, character_maximum_length
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'kualitas_minyak_laporan_pengiriman'
  AND column_name = 'kualitas_minyak_id';

-- Nilai yang mungkin sudah terpotong sebelum patch tidak dapat direkonstruksi
-- hanya dengan pelebaran kolom. Jangan mengarang ID atau mengosongkan ledger.
