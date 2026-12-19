-- Skema PostgreSQL setara migrasi Laravel untuk penyimpanan pembacaan ATG.
BEGIN;

CREATE TABLE IF NOT EXISTS atg_tank_readings (
    id BIGSERIAL PRIMARY KEY,
    site VARCHAR(80) NOT NULL,
    tank SMALLINT NOT NULL,
    source_id BIGINT,
    product INTEGER,
    measured_at TIMESTAMP(6) WITHOUT TIME ZONE NOT NULL,
    level_mm NUMERIC(18, 6),
    temp_c NUMERIC(18, 6),
    volume_l NUMERIC(18, 6),
    tc_volume_l NUMERIC(18, 6),
    water NUMERIC(18, 6),
    history_synced BOOLEAN NOT NULL DEFAULT FALSE
);

COMMENT ON COLUMN atg_tank_readings.measured_at IS 'Waktu pengukuran WIB (Asia/Jakarta)';

CREATE UNIQUE INDEX IF NOT EXISTS atg_readings_site_tank_time_unique
    ON atg_tank_readings (site, tank, measured_at);

CREATE INDEX IF NOT EXISTS atg_readings_tank_time_index
    ON atg_tank_readings (tank, measured_at);

-- Catat migrasi bila tabel migrasi Laravel sudah tersedia.
DO $$
BEGIN
    IF to_regclass('migrations') IS NOT NULL THEN
        LOCK TABLE migrations IN SHARE ROW EXCLUSIVE MODE;

        INSERT INTO migrations (migration, batch)
        SELECT '2026_12_19_000001_create_atg_tank_readings_table', COALESCE(MAX(batch), 0) + 1
        FROM migrations
        HAVING NOT EXISTS (
            SELECT 1 FROM migrations WHERE migration = '2026_12_19_000001_create_atg_tank_readings_table'
        );
    END IF;
END $$;

COMMIT;

-- Contoh query baca untuk Tangki 1, waktu dalam WIB:
-- SELECT measured_at, volume_l, tc_volume_l, temp_c, level_mm, water
-- FROM atg_tank_readings
-- WHERE site = '24.34520' AND tank = 1
-- ORDER BY measured_at DESC;

-- Bentuk query simpan dengan parameter terikat (waktu dalam WIB):
-- INSERT INTO atg_tank_readings
--     (site, tank, source_id, measured_at, product, volume_l, tc_volume_l, temp_c, level_mm, water)
-- VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
-- ON CONFLICT (site, tank, measured_at) DO NOTHING;
