-- Penanda produk yang lanjut dibayar. Jalankan SEBELUM kode baru dipakai.
-- Semua produk lama otomatis bernilai true (lanjut).
ALTER TABLE detail_rencana_pembelian
    ADD COLUMN IF NOT EXISTS is_lanjut_bayar boolean NOT NULL DEFAULT true;
