-- psql, satu SPBU. Default simulasi. Mode simpan melepaskan SELURUH penugasan selain superadmin.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path = public;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE spbu, divisi, level, jabatan, jabatan_member, member, userlogin IN SHARE ROW EXCLUSIVE MODE;
\ir kondisi.sql
SELECT :'kondisi' AS sebelum, md5(:'kondisi') AS kode_awal \gset
\if :{?konfirmasi}
    SELECT set_config('spbu.konfirmasi', :'konfirmasi', true) AS tanda \gset
    SELECT set_config('spbu.kode_awal', :'kode_awal', true) AS awal \gset
    DO $$ BEGIN
        IF current_setting('spbu.konfirmasi') IS DISTINCT FROM 'RESET-' || current_setting('spbu.kode_awal') THEN
            RAISE EXCEPTION 'Kode salah atau data berubah. Audit ulang.';
        END IF;
    END $$;
\endif

DO $cek$
DECLARE
    kantor uuid;
    admin_id uuid;
    nama text[] := ARRAY['Super Admin', 'Komisaris', 'Direktur Utama', 'Direktur',
        'Manajer / Penanggung Jawab Operasional SPBU/ Pengawas', 'Supervisor',
        'Administrasi', 'Operator', 'Keamanan', 'Kebersihan', 'Teknisi'];
BEGIN
    SELECT spbu_id INTO STRICT kantor FROM spbu WHERE deleted_at IS NULL;
    SELECT u.member_id INTO STRICT admin_id FROM userlogin u JOIN member m USING (member_id)
    WHERE u.username = 'superadmin' AND u.is_aktif AND u.deleted_at IS NULL AND m.deleted_at IS NULL;
    IF (SELECT count(*) FROM userlogin WHERE member_id = admin_id AND deleted_at IS NULL) <> 1
       OR EXISTS (SELECT 1 FROM divisi WHERE deleted_at IS NULL AND spbu_id <> kantor)
       OR (SELECT count(*) FROM divisi WHERE deleted_at IS NULL) <> 7
       OR (SELECT count(*) FROM level WHERE deleted_at IS NULL) <> cardinality(nama)
       OR (SELECT count(DISTINCT l.nama_level) FROM level l JOIN divisi d USING (divisi_id)
           WHERE l.deleted_at IS NULL AND d.deleted_at IS NULL AND l.is_aktif AND d.is_aktif
             AND l.nama_level = ANY(nama)) <> cardinality(nama)
       OR NOT EXISTS (SELECT 1 FROM level l JOIN divisi d USING (divisi_id)
           WHERE l.deleted_at IS NULL AND l.nama_level = 'Operator'
             AND d.nama_divisi IN ('Manajemen Operasional', 'Pelaksana Operasional'))
       OR NOT EXISTS (SELECT 1 FROM level l JOIN jabatan j USING (level_id)
           WHERE l.nama_level = 'Super Admin' AND j.nama_jabatan = l.nama_level
             AND l.deleted_at IS NULL AND j.deleted_at IS NULL AND j.is_aktif)
    THEN
        RAISE EXCEPTION 'Data berbeda dari konfigurasi SPBU yang ditinjau. Periksa audit dan pemetaan.';
    END IF;
    IF (SELECT count(*) FROM jabatan_member) <= 1 THEN
        RAISE EXCEPTION 'Hanya tersisa nol/satu penugasan. Periksa hasil audit, jangan mengulang reset.';
    END IF;
END
$cek$;

\ir ../2026_12_19_sinkron_level_jabatan.sql
DO $cek$
BEGIN
    IF (SELECT count(*) FROM jabatan WHERE deleted_at IS NULL) <> 11
       OR (SELECT count(DISTINCT l.level_id) FROM level l JOIN jabatan j USING (level_id)
           WHERE l.deleted_at IS NULL AND j.deleted_at IS NULL
             AND (j.nama_jabatan, j.keterangan, j.is_aktif)
                 IS NOT DISTINCT FROM (l.nama_level, l.keterangan, l.is_aktif)) <> 11
       OR NOT EXISTS (SELECT 1 FROM level l JOIN divisi d USING (divisi_id)
           WHERE l.deleted_at IS NULL AND l.nama_level = 'Operator' AND d.nama_divisi = 'Pelaksana Operasional')
       OR (SELECT count(*) FROM jabatan_member) <> 1
       OR NOT EXISTS (SELECT 1 FROM jabatan_member jm JOIN userlogin u USING (member_id)
           JOIN jabatan j USING (jabatan_id) WHERE u.username = 'superadmin' AND j.nama_jabatan = 'Super Admin')
    THEN RAISE EXCEPTION 'Hasil tidak cocok. Batalkan seluruh transaksi.';
    END IF;
END
$cek$;
SELECT '11 pasangan cocok, Operator di Pelaksana Operasional, hanya superadmin ditugaskan' AS hasil;
\if :{?konfirmasi}
    \ir kondisi.sql
    CREATE TEMP TABLE cadangan_peran ON COMMIT DROP AS
        SELECT :'sebelum'::jsonb AS sebelum, :'kondisi'::jsonb AS sesudah;
    -- File klien psql. Jalankan dalam direktori privat baru yang kosong.
    \copy cadangan_peran TO 'pemulihan.csv' WITH (FORMAT csv)
    COMMIT;
    \echo 'Tersimpan. Amankan pemulihan.csv dan audit ulang.'
\else
    ROLLBACK;
    \echo 'Simulasi selesai. Tidak ada perubahan tersimpan.'
\endif
