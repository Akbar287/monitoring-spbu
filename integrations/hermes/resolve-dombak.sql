-- Lookup dombak READ-ONLY untuk helper Hermes; bukan migrasi database.
-- Jalankan dengan psql dan parameter terkutip (jangan interpolasi caption ke SQL):
--   psql ... -v spbu_id='UUID_SPBU_TERVERIFIKASI' -v nama_dombak='DM2-PL' -f resolve-dombak.sql
-- Optional: -v aliases_json='{"PL1":"UUID_DOMBAK_YANG_SUDAH_DISETUJUI"}'
-- spbu_id dan aliases_json harus berasal dari konfigurasi pengelola/gateway,
-- bukan klaim anggota grup. Verifikasi pengirim tetap dilakukan terpisah.
-- Jika hasil bukan MATCHED, jangan melakukan INSERT/UPDATE pengukuran.

\if :{?aliases_json}
\else
\set aliases_json '{}'
\endif

WITH masukan AS (
    SELECT btrim(:'spbu_id') AS spbu_id,
           btrim(:'nama_dombak') AS nama,
           :'aliases_json'::jsonb AS aliases
), scope AS (
    SELECT s.spbu_id FROM public.spbu s CROSS JOIN masukan i
    WHERE s.spbu_id::text = i.spbu_id AND s.deleted_at IS NULL
), sumber AS (
    SELECT 'input'::text AS jenis, ''::text AS id, i.nama AS nama,
           false AS aktif FROM masukan i
    UNION ALL
    SELECT 'master', d.dombak_id::text, d.nama_dombak,
           lower(btrim(coalesce(d.is_aktif::text, ''))) IN ('1','true','t')
    FROM public.dombak d JOIN scope s ON s.spbu_id = d.spbu_id
), kunci AS (
    SELECT *,
        lower(regexp_replace(nama, '[^a-zA-Z0-9]', '', 'g')) AS lengkap,
        lower(regexp_replace(regexp_replace(nama, '\([^)]*\)', '', 'g'), '[^a-zA-Z0-9]', '', 'g')) AS dasar
    FROM sumber
), normal AS (
    SELECT *, regexp_replace(dasar, '^(dombak|tangki)', 'dm') AS ringkas
    FROM kunci
), alias_resmi AS (
    SELECT lower(regexp_replace(a.key, '[^a-zA-Z0-9]', '', 'g')) AS alias,
           a.value AS dombak_id
    FROM masukan i CROSS JOIN LATERAL jsonb_each_text(i.aliases) a
), nilai AS (
    SELECT m.*, CASE
        WHEN m.id = btrim(i.nama) THEN 1
        WHEN m.lengkap = i.lengkap AND i.lengkap <> '' THEN 2
        WHEN EXISTS (SELECT 1 FROM alias_resmi a WHERE a.alias = i.lengkap AND a.dombak_id = m.id) THEN 3
        WHEN m.ringkas = i.ringkas AND i.ringkas <> '' AND i.nama !~ '[()]' THEN 4
        -- DM2 tidak boleh cocok dengan DM20. Product suffix yang berbeda
        -- tidak disamakan: DM2-BS tidak boleh jatuh ke DM2-PL.
        WHEN i.ringkas ~ '^dm[0-9]+$'
          AND i.nama !~ '[()]'
          AND m.ringkas ~ '^dm[0-9]+[a-z]'
          AND coalesce(nullif(ltrim(substring(i.ringkas FROM '^dm([0-9]+)'), '0'), ''), '0')
            = coalesce(nullif(ltrim(substring(m.ringkas FROM '^dm([0-9]+)'), '0'), ''), '0') THEN 5
        -- PX tidak boleh cocok dengan PDX; PL/BS ganda menghasilkan AMBIGUOUS.
        WHEN i.ringkas ~ '^[a-z]+$'
          AND i.nama !~ '[()]'
          AND m.ringkas ~ '^dm[0-9]+[a-z]'
          AND regexp_replace(m.ringkas, '^dm[0-9]+', '') = i.ringkas THEN 6
        ELSE NULL
    END AS prioritas
    FROM normal m CROSS JOIN normal i
    WHERE m.jenis = 'master' AND i.jenis = 'input'
), calon AS (
    SELECT * FROM nilai
    WHERE prioritas = (SELECT min(prioritas) FROM nilai)
), ringkasan AS (
    SELECT count(*) AS jumlah,
           coalesce(bool_and(aktif), false) AS aktif,
           min(id) AS id,
           min(nama) AS nama,
           coalesce(jsonb_agg(jsonb_build_object(
               'dombak_id', id, 'nama_dombak', nama, 'aktif', aktif,
               'prioritas', prioritas) ORDER BY nama, id), '[]'::jsonb) AS kandidat
    FROM calon
)
SELECT jsonb_build_object(
    'status', CASE
        WHEN NOT EXISTS (SELECT 1 FROM scope) THEN 'SCOPE_UNRESOLVED'
        WHEN r.jumlah = 0 THEN 'NOT_FOUND'
        WHEN r.jumlah > 1 THEN 'AMBIGUOUS'
        WHEN NOT r.aktif THEN 'INACTIVE'
        ELSE 'MATCHED'
    END,
    'jumlah_kandidat', r.jumlah,
    'dombak_id', CASE WHEN r.jumlah = 1 AND r.aktif THEN r.id END,
    'nama_dombak', CASE WHEN r.jumlah = 1 AND r.aktif THEN r.nama END,
    'kandidat', r.kandidat,
    'daftar_dombak_aktif', (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'dombak_id', id, 'nama_dombak', nama) ORDER BY nama, id), '[]'::jsonb)
        FROM normal WHERE jenis = 'master' AND aktif)
) AS hasil
FROM ringkasan r;
