-- Baca satu tahap Kualitas Minyak yang sudah disetujui; SELECT saja.
-- Parameter psql wajib: spbu_id, kualitas_minyak_id, tahap, penerimaan_id.
-- PAGI memakai penerimaan_id=''; PENERIMAAN/AKHIR memakai ID anak yang tepat.
-- Scope berasal dari konfigurasi pengelola, referensi dari pemetaan kode persisten.
-- Jalankan SETELAH COMMIT persetujuan. Bukan operasi persetujuan/izin akses.
-- Timestamp aplikasi tanpa zona waktu adalah waktu lokal Asia/Jakarta.

WITH masukan AS (
    SELECT btrim(:'spbu_id') AS spbu_id,
           btrim(:'kualitas_minyak_id') AS kualitas_minyak_id,
           upper(btrim(:'tahap')) AS tahap,
           btrim(:'penerimaan_id') AS penerimaan_id
), referensi AS (
    SELECT *,
           spbu_id <> '' AND kualitas_minyak_id <> '' AND (
               (tahap = 'PAGI' AND penerimaan_id = '') OR
               (tahap IN ('PENERIMAAN', 'AKHIR') AND penerimaan_id ~ '^[1-9][0-9]*$')
           ) AS valid
    FROM masukan
), formulir AS (
    SELECT k.*
    FROM public.kualitas_minyak k CROSS JOIN referensi r
    WHERE r.valid AND k.spbu_id = r.spbu_id
      AND k.kualitas_minyak_id = r.kualitas_minyak_id
), pemeriksaan AS (
    SELECT 'PAGI'::text AS tahap, NULL::bigint AS penerimaan_id,
           k.disetujui_pada,
           nullif(btrim(k.disetujui_oleh), '') IS NOT NULL
             AND nullif(btrim(k.nama_penyetuju), '') IS NOT NULL
             AND nullif(btrim(k.dibuat_oleh), '') IS NOT NULL
             AND nullif(btrim(k.nama_operator), '') IS NOT NULL
             AND k.jam_awal IS NOT NULL AND k.density_awal IS NOT NULL
             AND k.suhu_awal IS NOT NULL AND k.density_15_awal IS NOT NULL
             AND k.astm_awal_id IS NOT NULL AND k.tinggi_air IS NOT NULL AS lengkap,
           jsonb_build_object(
               'waktu_pengukuran', k.tanggal + k.jam_awal,
               'density_observed', k.density_awal, 'suhu', k.suhu_awal,
               'density_15', k.density_15_awal, 'astm_id', k.astm_awal_id,
               'tinggi_air', k.tinggi_air, 'operator_id', k.dibuat_oleh,
               'nama_operator', k.nama_operator, 'penyetuju_id', k.disetujui_oleh,
               'nama_penyetuju', k.nama_penyetuju, 'disetujui_pada', k.disetujui_pada,
               'catatan', k.catatan, 'peringatan', '[]'::jsonb
           ) AS data
    FROM formulir k CROSS JOIN referensi r
    WHERE r.tahap = 'PAGI'

    UNION ALL

    SELECT 'PENERIMAAN', p.id, p.penerimaan_disetujui_pada,
           nullif(btrim(p.penerimaan_disetujui_oleh), '') IS NOT NULL
             AND nullif(btrim(p.penerimaan_nama_penyetuju), '') IS NOT NULL
             AND nullif(btrim(p.penerimaan_dibuat_oleh), '') IS NOT NULL
             AND nullif(btrim(p.penerimaan_nama_operator), '') IS NOT NULL
             AND p.waktu_penerimaan IS NOT NULL AND p.density_penerimaan IS NOT NULL
             AND p.suhu_penerimaan IS NOT NULL AND p.density_15_penerimaan IS NOT NULL
             AND p.astm_penerimaan_id IS NOT NULL AND p.density_15_pnbp IS NOT NULL
             AND p.selisih_density IS NOT NULL AND p.truk_berwenang IS NOT NULL
             AND nullif(btrim(p.nomor_mobil_tangki), '') IS NOT NULL
             AND nullif(btrim(p.nomor_pnbp), '') IS NOT NULL
             AND ((p.volume_pnbp IS NULL AND p.volume_diterima IS NULL) OR
                  (p.volume_pnbp > 0 AND p.volume_diterima IS NOT NULL)) AS lengkap,
           jsonb_build_object(
               'waktu_pengukuran', p.waktu_penerimaan,
               'density_observed', p.density_penerimaan, 'suhu', p.suhu_penerimaan,
               'density_15', p.density_15_penerimaan, 'astm_id', p.astm_penerimaan_id,
               'operator_id', p.penerimaan_dibuat_oleh,
               'nama_operator', p.penerimaan_nama_operator,
               'penyetuju_id', p.penerimaan_disetujui_oleh,
               'nama_penyetuju', p.penerimaan_nama_penyetuju,
               'disetujui_pada', p.penerimaan_disetujui_pada,
               'nomor_mobil_tangki', p.nomor_mobil_tangki,
               'nomor_pnbp', p.nomor_pnbp, 'density_15_pnbp', p.density_15_pnbp,
               'selisih_density', p.selisih_density, 'truk_berwenang', p.truk_berwenang,
               'volume_pnbp', p.volume_pnbp, 'volume_diterima', p.volume_diterima,
               'selisih_volume_persen',
                   (p.volume_diterima - p.volume_pnbp) / nullif(p.volume_pnbp, 0) * 100,
               'catatan', p.catatan_penerimaan,
               'peringatan',
                   CASE WHEN NOT p.truk_berwenang
                        THEN '["Truk tidak berwenang."]'::jsonb ELSE '[]'::jsonb END ||
                   CASE WHEN abs(p.selisih_density) > 0.005
                        THEN '["Selisih density penerimaan melebihi 0,005 g/cm³."]'::jsonb
                        ELSE '[]'::jsonb END ||
                   CASE WHEN abs(p.volume_diterima - p.volume_pnbp)
                                 / nullif(p.volume_pnbp, 0) * 100 > 0.15
                        THEN '["Selisih volume penerimaan melebihi 0,15%."]'::jsonb
                        ELSE '[]'::jsonb END
           )
    FROM formulir k
    JOIN public.kualitas_minyak_penerimaan p USING (kualitas_minyak_id)
    CROSS JOIN referensi r
    WHERE r.tahap = 'PENERIMAAN' AND p.id::text = r.penerimaan_id

    UNION ALL

    SELECT 'AKHIR', p.id, p.akhir_disetujui_pada,
           nullif(btrim(p.akhir_disetujui_oleh), '') IS NOT NULL
             AND nullif(btrim(p.akhir_nama_penyetuju), '') IS NOT NULL
             AND nullif(btrim(p.akhir_dibuat_oleh), '') IS NOT NULL
             AND nullif(btrim(p.akhir_nama_operator), '') IS NOT NULL
             AND p.waktu_akhir IS NOT NULL AND p.density_akhir IS NOT NULL
             AND p.suhu_akhir IS NOT NULL AND p.density_15_akhir IS NOT NULL
             AND p.astm_akhir_id IS NOT NULL
             AND p.waktu_akhir >= p.waktu_penerimaan + interval '2 hours' AS lengkap,
           jsonb_build_object(
               'waktu_pengukuran', p.waktu_akhir,
               'waktu_penerimaan', p.waktu_penerimaan,
               'density_observed', p.density_akhir, 'suhu', p.suhu_akhir,
               'density_15', p.density_15_akhir, 'astm_id', p.astm_akhir_id,
               'operator_id', p.akhir_dibuat_oleh, 'nama_operator', p.akhir_nama_operator,
               'penyetuju_id', p.akhir_disetujui_oleh,
               'nama_penyetuju', p.akhir_nama_penyetuju,
               'disetujui_pada', p.akhir_disetujui_pada, 'catatan', p.catatan_akhir,
               'peringatan', '[]'::jsonb
           )
    FROM formulir k
    JOIN public.kualitas_minyak_penerimaan p USING (kualitas_minyak_id)
    CROSS JOIN referensi r
    WHERE r.tahap = 'AKHIR' AND p.id::text = r.penerimaan_id
), hasil AS (
    SELECT r.*, k.nomor_spbu, k.nama_dombak, k.nama_produk, k.tanggal,
           k.dombak_id, k.produk_id, p.data, p.penerimaan_id AS id_anak,
           'km:' || r.kualitas_minyak_id || ':' || r.tahap ||
               CASE WHEN p.penerimaan_id IS NULL THEN ''
                    ELSE ':' || p.penerimaan_id::text END AS record_key,
           CASE
               WHEN NOT r.valid THEN 'INVALID_REFERENCE'
               WHEN p.tahap IS NULL THEN 'NOT_FOUND'
               WHEN p.disetujui_pada IS NULL THEN 'NOT_APPROVED'
               WHEN NOT coalesce(p.lengkap, false)
                 OR k.tanggal IS NULL
                 OR nullif(btrim(k.nomor_spbu), '') IS NULL
                 OR nullif(btrim(k.nama_dombak), '') IS NULL
                 OR nullif(btrim(k.nama_produk), '') IS NULL THEN 'INCOMPLETE'
               ELSE 'APPROVED'
           END AS status
    FROM referensi r
    LEFT JOIN formulir k ON true
    LEFT JOIN pemeriksaan p ON true
)
SELECT jsonb_build_object(
    'status', status,
    'record_key', CASE WHEN status = 'APPROVED' THEN record_key END,
    'data', CASE WHEN status = 'APPROVED' THEN jsonb_build_object(
        'spbu_id', spbu_id, 'kualitas_minyak_id', kualitas_minyak_id,
        'dombak_id', dombak_id, 'produk_id', produk_id,
        'nomor_spbu', nomor_spbu, 'nama_dombak', nama_dombak,
        'nama_produk', nama_produk, 'tanggal_formulir', tanggal,
        'tahap', tahap, 'penerimaan_id', id_anak, 'timezone', 'Asia/Jakarta',
        'satuan_density', 'g/cm3', 'satuan_suhu', 'C', 'satuan_tinggi_air', 'cm'
    ) || data END
) AS hasil
FROM hasil;
