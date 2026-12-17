-- Resolusi konteks SPBU grup Hermes; SELECT saja, bukan migrasi/izin akses.
-- Parameter psql:
--   -v group_id='ID_GRUP_DARI_METADATA_GATEWAY'
--   -v group_map_json='<isi grup-spbu.json yang dikelola pengelola>'
-- Pemetaan grup ini dikonfirmasi oleh pengelola, bukan diambil dari caption.
-- Identitas pengirim, akun aktif, dan jabatan tetap harus diverifikasi terpisah.
-- spbu_member tidak mempunyai kolom is_aktif. Tabel spbu tidak mempunyai
-- kolom is_aktif; modelnya memakai deleted_at. Jangan mengarang kondisi aktif.

WITH masukan AS (
    SELECT btrim(:'group_id') AS group_id,
           :'group_map_json'::jsonb AS peta
), konteks AS (
    SELECT group_id,
           peta ? group_id AS grup_terdaftar,
           nullif(regexp_replace(coalesce(peta -> group_id ->> 'nomor_spbu', ''), '[^0-9]', '', 'g'), '') AS nomor_spbu
    FROM masukan
), calon AS (
    SELECT s.spbu_id::text AS spbu_id, s.nomor_spbu, s.nama_spbu
    FROM public.spbu s CROSS JOIN konteks k
    WHERE s.deleted_at IS NULL
      AND k.nomor_spbu IS NOT NULL
      AND regexp_replace(s.nomor_spbu, '[^0-9]', '', 'g') = k.nomor_spbu
), ringkasan AS (
    SELECT count(*) AS jumlah, min(spbu_id) AS spbu_id,
           min(nomor_spbu) AS nomor_spbu, min(nama_spbu) AS nama_spbu,
           coalesce(jsonb_agg(jsonb_build_object(
               'spbu_id', spbu_id, 'nomor_spbu', nomor_spbu,
               'nama_spbu', nama_spbu) ORDER BY spbu_id), '[]'::jsonb) AS kandidat
    FROM calon
)
SELECT jsonb_build_object(
    'status', CASE
        WHEN NOT k.grup_terdaftar THEN 'GROUP_UNMAPPED'
        WHEN k.nomor_spbu IS NULL THEN 'GROUP_SPBU_NOT_CONFIGURED'
        WHEN r.jumlah = 0 THEN 'SPBU_NOT_FOUND'
        WHEN r.jumlah > 1 THEN 'SPBU_AMBIGUOUS'
        ELSE 'MATCHED'
    END,
    'sumber_konteks', 'konfigurasi_grup_pengelola',
    'group_id', k.group_id,
    'nomor_spbu_konfigurasi', k.nomor_spbu,
    'jumlah_kandidat', r.jumlah,
    'spbu_id', CASE WHEN r.jumlah = 1 THEN r.spbu_id END,
    'nomor_spbu', CASE WHEN r.jumlah = 1 THEN r.nomor_spbu END,
    'nama_spbu', CASE WHEN r.jumlah = 1 THEN r.nama_spbu END,
    'kandidat', r.kandidat
) AS hasil
FROM konteks k CROSS JOIN ringkasan r;
