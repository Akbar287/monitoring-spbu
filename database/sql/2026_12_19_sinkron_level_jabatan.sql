-- PostgreSQL, sekali jalan untuk satu SPBU. Cadangkan data sebelum menjalankan.
-- PERHATIAN: seluruh penugasan di jabatan_member selain superadmin akan dilepas.
-- Blok DO bersifat atomik. Data yang sudah diarsipkan tidak disentuh.
DO $sinkron$
DECLARE
    akun uuid;
    peran uuid;
    pelaksana uuid;
    operator_id uuid;
BEGIN
    LOCK TABLE divisi, level, jabatan, jabatan_member IN SHARE ROW EXCLUSIVE MODE;

    SELECT u.member_id INTO STRICT akun
    FROM userlogin u JOIN member m ON m.member_id = u.member_id
    WHERE u.username = 'superadmin' AND u.is_aktif
      AND u.deleted_at IS NULL AND m.deleted_at IS NULL
    FOR UPDATE OF u, m;

    SELECT divisi_id INTO STRICT pelaksana FROM divisi
    WHERE nama_divisi = 'Pelaksana Operasional' AND deleted_at IS NULL AND is_aktif;
    SELECT level_id INTO STRICT operator_id FROM level
    WHERE nama_level = 'Operator' AND deleted_at IS NULL;

    IF EXISTS (
        SELECT level_id FROM jabatan WHERE deleted_at IS NULL
        GROUP BY level_id HAVING count(*) > 1
    ) OR EXISTS (
        SELECT 1 FROM jabatan j LEFT JOIN level l ON l.level_id = j.level_id
        WHERE j.deleted_at IS NULL AND (l.level_id IS NULL OR l.deleted_at IS NOT NULL)
    ) THEN
        RAISE EXCEPTION 'Ditemukan jabatan ganda atau tanpa level yang valid';
    END IF;

    UPDATE level SET divisi_id = pelaksana, updated_at = now()
    WHERE level_id = operator_id AND divisi_id IS DISTINCT FROM pelaksana;

    -- Pertahankan ID jabatan yang sudah dipakai di jadwal, gaji dan setoran.
    UPDATE jabatan j
    SET nama_jabatan = l.nama_level, keterangan = l.keterangan,
        is_aktif = l.is_aktif, updated_at = now()
    FROM level l
    WHERE l.level_id = j.level_id AND j.deleted_at IS NULL AND l.deleted_at IS NULL
      AND (j.nama_jabatan, j.keterangan, j.is_aktif)
          IS DISTINCT FROM (l.nama_level, l.keterangan, l.is_aktif);

    INSERT INTO jabatan (jabatan_id, level_id, nama_jabatan, keterangan, is_aktif, created_at, updated_at)
    SELECT gen_random_uuid(), l.level_id, l.nama_level, l.keterangan, l.is_aktif, now(), now()
    FROM level l
    WHERE l.deleted_at IS NULL AND NOT EXISTS (
        SELECT 1 FROM jabatan j WHERE j.level_id = l.level_id AND j.deleted_at IS NULL
    );

    SELECT j.jabatan_id INTO STRICT peran
    FROM jabatan j JOIN level l ON l.level_id = j.level_id
    WHERE l.nama_level = 'Super Admin' AND j.nama_jabatan = l.nama_level
      AND l.deleted_at IS NULL AND j.deleted_at IS NULL AND l.is_aktif AND j.is_aktif;

    DELETE FROM jabatan_member;
    INSERT INTO jabatan_member (member_id, jabatan_id) VALUES (akun, peran);
END
$sinkron$;
