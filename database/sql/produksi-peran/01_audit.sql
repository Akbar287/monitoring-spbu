\set ON_ERROR_STOP on
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL search_path = public;
SELECT current_database() AS basis_data, current_user AS pengguna, version() AS versi;
SELECT nomor_spbu FROM spbu WHERE deleted_at IS NULL;
SELECT (SELECT count(*) FROM divisi WHERE deleted_at IS NULL) AS divisi,
       (SELECT count(*) FROM level WHERE deleted_at IS NULL) AS level,
       (SELECT count(*) FROM jabatan WHERE deleted_at IS NULL) AS jabatan,
       (SELECT count(*) FROM jabatan_member) AS penugasan;

SELECT d.nama_divisi, l.nama_level, j.nama_jabatan, l.is_aktif AS level_aktif, j.is_aktif AS jabatan_aktif,
       CASE WHEN d.divisi_id IS NULL THEN 'divisi hilang/arsip'
            WHEN j.jabatan_id IS NULL THEN 'belum ada jabatan'
            WHEN count(*) OVER (PARTITION BY l.level_id) > 1 THEN 'jabatan ganda'
            WHEN j.nama_jabatan IS DISTINCT FROM l.nama_level THEN 'nama berbeda'
            WHEN j.is_aktif IS DISTINCT FROM l.is_aktif THEN 'status berbeda'
            WHEN j.keterangan IS DISTINCT FROM l.keterangan THEN 'keterangan berbeda'
            ELSE 'sesuai' END AS hasil
FROM level l
LEFT JOIN divisi d ON d.divisi_id = l.divisi_id AND d.deleted_at IS NULL
LEFT JOIN jabatan j ON j.level_id = l.level_id AND j.deleted_at IS NULL
WHERE l.deleted_at IS NULL ORDER BY 1, 2, 3;

SELECT j.nama_jabatan, count(*) AS penugasan FROM jabatan_member jm
LEFT JOIN jabatan j USING (jabatan_id) GROUP BY 1 ORDER BY 1;
SELECT u.username, u.is_aktif, j.nama_jabatan, l.nama_level
FROM userlogin u JOIN member m USING (member_id)
LEFT JOIN jabatan_member jm USING (member_id)
LEFT JOIN jabatan j USING (jabatan_id) LEFT JOIN level l USING (level_id)
WHERE u.username = 'superadmin' AND u.deleted_at IS NULL AND m.deleted_at IS NULL;

SELECT count(*) AS akun_aktif, count(*) FILTER (WHERE u.username <> 'superadmin'
    AND EXISTS (SELECT 1 FROM jabatan_member jm WHERE jm.member_id = u.member_id)
) AS akun_aktif_kehilangan_penugasan
FROM userlogin u JOIN member m USING (member_id)
WHERE u.is_aktif AND u.deleted_at IS NULL AND m.deleted_at IS NULL;

SELECT to_regclass('public.atg_tank_readings') AS tabel_atg,
       EXISTS (SELECT 1 FROM migrations WHERE migration = '2026_12_19_000001_create_atg_tank_readings_table') AS migrasi_atg;
\ir kondisi.sql
SELECT md5(:'kondisi') AS kode_audit;
ROLLBACK;
