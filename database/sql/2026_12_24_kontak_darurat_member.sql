-- Kontak darurat pegawai. Aman dijalankan ulang; kolom yang sudah ada dilewati.
ALTER TABLE member
    ADD COLUMN IF NOT EXISTS nama_emergency varchar(255),
    ADD COLUMN IF NOT EXISTS no_hp_emergency varchar(16),
    ADD COLUMN IF NOT EXISTS no_wa_emergency varchar(16);
