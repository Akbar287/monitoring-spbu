-- Hanya untuk pembatalan sebelum penugasan/transaksi baru. Default simulasi.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path = public;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE spbu, divisi, level, jabatan, jabatan_member, member, userlogin IN SHARE ROW EXCLUSIVE MODE;
CREATE TEMP TABLE cadangan_peran (sebelum jsonb NOT NULL, sesudah jsonb NOT NULL) ON COMMIT DROP;
\copy cadangan_peran FROM 'pemulihan.csv' WITH (FORMAT csv)
\ir kondisi.sql
CREATE TEMP TABLE keadaan_peran ON COMMIT DROP AS SELECT :'kondisi'::jsonb AS aktual;
DO $pulih$
DECLARE
    asal jsonb;
    hasil jsonb;
BEGIN
    SELECT sebelum, sesudah INTO STRICT asal, hasil FROM cadangan_peran;
    IF hasil IS DISTINCT FROM (SELECT aktual FROM keadaan_peran)
       OR (asal->'spbu') IS DISTINCT FROM (hasil->'spbu')
       OR (asal->'db') IS DISTINCT FROM (hasil->'db')
       OR COALESCE(jsonb_array_length(asal->'penugasan'), 0) <= 1
    THEN RAISE EXCEPTION 'Cadangan tidak cocok atau data telah berubah. Tinjau secara manual.';
    END IF;
    UPDATE level l SET divisi_id = lama.divisi_id, updated_at = lama.updated_at
    FROM jsonb_populate_recordset(NULL::level, asal->'level') lama
    WHERE l.level_id = lama.level_id AND l.divisi_id IS DISTINCT FROM lama.divisi_id;

    UPDATE jabatan j SET nama_jabatan = lama.nama_jabatan, keterangan = lama.keterangan,
        is_aktif = lama.is_aktif, updated_at = lama.updated_at
    FROM jsonb_populate_recordset(NULL::jabatan, asal->'jabatan') lama
    WHERE j.jabatan_id = lama.jabatan_id AND to_jsonb(j) IS DISTINCT FROM to_jsonb(lama);

    -- Arsipkan hanya jabatan baru. Tidak memicu penghapusan data berelasi.
    UPDATE jabatan j SET deleted_at = now(), updated_at = now(), is_aktif = false
    WHERE NOT EXISTS (SELECT 1 FROM jsonb_populate_recordset(NULL::jabatan, asal->'jabatan') lama
                      WHERE j.jabatan_id = lama.jabatan_id);

    DELETE FROM jabatan_member;
    INSERT INTO jabatan_member (member_id, jabatan_id)
    SELECT member_id, jabatan_id FROM jsonb_populate_recordset(NULL::jabatan_member, asal->'penugasan');

    IF (SELECT jsonb_agg(jm ORDER BY member_id, jabatan_id) FROM jabatan_member jm)
        IS DISTINCT FROM (asal->'penugasan')
       OR (SELECT jsonb_agg(l ORDER BY level_id) FROM level l) IS DISTINCT FROM (asal->'level')
       OR (SELECT jsonb_agg(j ORDER BY jabatan_id) FROM jabatan j WHERE deleted_at IS NULL)
        IS DISTINCT FROM (SELECT jsonb_agg(j ORDER BY jabatan_id)
            FROM jsonb_populate_recordset(NULL::jabatan, asal->'jabatan') j WHERE deleted_at IS NULL)
    THEN RAISE EXCEPTION 'Pemulihan tidak lengkap.';
    END IF;
END
$pulih$;
SELECT count(*) AS jumlah_penugasan_lama FROM jabatan_member;
\if :{?pulihkan}
    SELECT :'pulihkan' = 'PULIHKAN' AS setuju \gset
    \if :setuju
        COMMIT;
        \echo 'Penugasan lama dipulihkan. Jabatan baru diarsipkan.'
    \else
        ROLLBACK;
        \echo 'Konfirmasi tidak cocok. Dibatalkan.'
    \endif
\else
    ROLLBACK;
    \echo 'Simulasi pemulihan selesai. Tidak ada perubahan tersimpan.'
\endif
