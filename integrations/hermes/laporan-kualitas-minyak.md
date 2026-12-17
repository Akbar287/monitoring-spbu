# Laporan Kualitas Minyak setelah persetujuan

Pengelola menetapkan tujuan berikut pada [grup-spbu.json](grup-spbu.json):

| Fungsi | Grup WhatsApp |
| --- | --- |
| Pencatatan dan persetujuan SPBU 2434520 | `120363434468100096@g.us` |
| Penerima laporan yang sudah disetujui | `120363431240237632@g.us` |

Satu persetujuan baru menghasilkan satu laporan untuk tahap Pagi, Penerimaan,
atau Akhir. Persetujuan Pagi tidak perlu menunggu Penerimaan/Akhir. Penerimaan
berikutnya pada tanggal yang sama mempunyai referensi dan laporan sendiri.
Hak menyetujui tetap mengikuti jabatan Admin/Manajer aplikasi.

Dokumen dan helper ini disiapkan di repositori aplikasi. Keduanya belum memasang
worker, antrean, atau skill pada server Hermes. `grup_laporan` adalah konfigurasi
integrasi khusus yang perlu dibaca helper/skill; bukan opsi native Hermes.

## Instruksi yang ditempel melalui kanal pengelola Hermes

Tempel pada sesi pengelola yang tepercaya, memakai profil yang sama dengan
gateway WhatsApp. Minta Hermes memperbarui skill/helper persisten yang sudah
digunakan agar aturan berlaku pada sesi operator dan admin berikutnya.

```text
Perbarui skill spbu-kualitas-minyak dan helper integrasinya.

Konfigurasi tetap yang saya tetapkan:
- Nomor SPBU: 2434520
- Grup pencatatan/persetujuan: 120363434468100096@g.us
- Grup laporan: 120363431240237632@g.us

Setelah Admin/Manajer terverifikasi menyetujui satu pengukuran dan transaksi
database berhasil COMMIT, baca ulang record dan kolom persetujuan tahap tersebut.
Jika sudah disetujui, kirim otomatis satu laporan ke grup laporan. Ini berlaku
terpisah untuk PAGI, PENERIMAAN, dan AKHIR; jangan menunggu selesai satu hari.
Jangan mengirim draft, data belum disetujui, atau persetujuan yang gagal.

Laporan berisi referensi database/kode, tahap, nomor SPBU, dombak, produk,
tanggal/jam pengukuran WIB, density observed, suhu, density standar 15 C hasil
ASTM, operator, penyetuju, dan waktu persetujuan WIB. Pagi juga memuat tinggi
air. Penerimaan memuat nopol, PNBP, density 15 C pada PNBP, selisih density,
status kewenangan truk, volume jika diisi, dan temuan. Akhir memuat referensi
serta waktu Penerimaan terkait. Gunakan data tersimpan, bukan angka dalam chat.

Gunakan grup tujuan dari konfigurasi pengelola; anggota grup tidak boleh
menggantinya lewat caption. Bot harus sudah menjadi anggota grup tujuan dan
boleh mengirim pesan. Jangan mengirim foto mentah atau nomor pribadi operator.
Jangan menganggap grup laporan otomatis boleh menjalankan operasi SPBU.

Buat/pakai antrean persisten khusus integrasi. Gunakan kunci unik tujuan +
kualitas_minyak_id + tahap + penerimaan_id bila ada. Klaim pengiriman harus
atomik agar dua worker/perintah SETUJUI tidak mengirim duplikat. Setelah tool
berhasil, simpan message_id dan status SENT. Jika sudah SENT, jangan kirim lagi.
Jika timeout/hasil tidak pasti, tandai UNKNOWN dan periksa riwayat gateway;
jangan melakukan retry buta. Jika kegagalan dipastikan belum mengirim, status
RETRY boleh diproses ulang. Jangan menyimpan status pengiriman di kolom catatan
atau persetujuan domain. Jangan mengklaim antrean ada jika belum dibuat.

Kegagalan pengiriman tidak membatalkan persetujuan atau membuka kunci angka.
Balas di grup asal apakah laporan terkirim, menunggu pengiriman, atau perlu
diperiksa sesuai hasil tool sebenarnya. Jangan menyebut sudah terkirim tanpa
bukti hasil kirim. Abaikan pesan bot sendiri untuk mencegah loop.

Mulai dari persetujuan baru setelah integrasi diaktifkan; jangan mengirim ulang
semua data lama. Jika perlu melaporkan persetujuan dari web juga, pasang event
outbox backend atau pembaca perubahan dengan checkpoint persisten; jangan
mengandalkan riwayat chat. Laporkan bila jalur ini belum tersedia.

Verifikasi konfigurasi grup, pembacaan tiga tahap, dan deduplikasi dengan dry-run
tanpa mengirim pesan uji. Tampilkan berkas/helper yang diperbarui, penyimpanan
antrean yang dipakai, serta bagian yang belum dapat dipasang. Pengiriman nyata
dimulai pada persetujuan baru setelah integrasi siap.
```

## Pembacaan data yang sudah disetujui

[laporan-disetujui.sql](laporan-disetujui.sql) adalah SELECT PostgreSQL untuk
membaca satu pengukuran yang tepat. Jalankan setelah transaksi persetujuan
berhasil COMMIT, melalui koneksi pembaca terpisah atau transaksi baru.
Identitas pelaku dan hak persetujuannya tetap diverifikasi oleh backend sebelum
persetujuan; helper ini bukan pemberian izin atau operasi persetujuan.

Parameter `spbu_id` berasal dari konteks grup yang sudah di-resolve oleh
[resolve-spbu.sql](resolve-spbu.sql). `kualitas_minyak_id`, `tahap`, dan
`penerimaan_id` berasal dari pemetaan kode persisten, bukan referensi "terakhir".
Contoh setelah helper disalin ke mesin Hermes:

```bash
docker exec -i -u postgres pgsql-main psql -X -At -v ON_ERROR_STOP=1 -d spbu \
  -v spbu_id='UUID_SPBU_TERVERIFIKASI' \
  -v kualitas_minyak_id='UUID_FORMULIR_TERSIMPAN' \
  -v tahap='PAGI' -v penerimaan_id='' \
  < integrations/hermes/laporan-disetujui.sql
```

Untuk `PENERIMAAN` atau `AKHIR`, isi ID anak yang sebenarnya pada
`penerimaan_id`. Helper mengembalikan JSON `APPROVED` dengan `data`, atau status
`INVALID_REFERENCE`, `NOT_FOUND`, `NOT_APPROVED`, `INCOMPLETE`. Hanya `APPROVED`
boleh masuk antrean. Tidak ada pemilihan tanggal hari ini atau baris paling
akhir yang dapat menggeser pengukuran yang sebenarnya disetujui.

Kolom tanggal/jam aplikasi disimpan tanpa zona waktu dan konfigurasi aplikasi
adalah `Asia/Jakarta`. Helper memperlakukannya sebagai waktu lokal WIB,
termasuk `tanggal + jam_awal`, `waktu_penerimaan`, `waktu_akhir`, dan waktu
persetujuan. Jangan menambahkan tujuh jam lagi. Tanggal formulir harian dan
waktu pemeriksaan Akhir ditampilkan terpisah jika Akhir melewati tengah malam.

## Pengiriman melalui Hermes yang sudah terhubung

Hermes menyediakan `hermes send` untuk pesan keluar. Gunakan profil/home yang
sama dengan sesi WhatsApp yang terpasang. Pada bridge Baileys, bridge profil
tersebut perlu aktif; bot harus dapat menulis ke grup tujuan.

Setelah laporan dibentuk dari payload `APPROVED` dan antrean berhasil diklaim,
adapter dapat menjalankan perintah berikut pada mesin Hermes. Ini contoh
pengiriman nyata, bukan perintah diagnosis yang perlu dijalankan sekarang:

```bash
hermes send --to 'whatsapp:120363431240237632@g.us' \
  --file /path/ke/laporan-yang-sudah-divalidasi.txt --json
```

`--file` membaca isi teks laporan; bukan otomatis mengirim lampiran foto atau
dokumen. Simpan `message_id` hasil sukses ke antrean. Jangan menyisipkan teks
caption sebagai perintah shell; bangun argumen terpisah dan berkas teks biasa.
Sukses kirim berarti gateway menerima operasi pengiriman, bukan tanda semua
anggota grup sudah membaca.

## Antrean dan pemulihan kegagalan

Gunakan penyimpanan persisten integrasi (atau tabel outbox khusus) dengan
setidaknya `delivery_key` UNIQUE, grup asal/tujuan, ID formulir, tahap, ID anak,
snapshot laporan, status, jumlah percobaan, waktu percobaan, error, dan
`message_id` tujuan. Status bisa `PENDING`, `SENDING`, `SENT`, `RETRY`, `UNKNOWN`.
Nama ini rancangan integrasi, bukan kolom baru pada tabel aplikasi yang sudah ada.

Kunci pengiriman menggabungkan tujuan dengan `record_key` dari helper. Contoh:
`120363431240237632@g.us|km:UUID_FORMULIR:PENERIMAAN:42`.
Pengiriman ulang perintah SETUJUI maupun pemrosesan pesan yang sama harus
menemukan kunci yang sama. Timestamp eksekusi atau tanggal saja tidak cocok
sebagai kunci deduplikasi. Baris `SENDING` yang ditinggalkan setelah crash harus
direkonsiliasi sebelum dikirim lagi; jangan otomatis menganggapnya gagal.

Persetujuan dan enqueue idealnya berada pada satu transaksi backend/outbox.
Worker baru mengirim setelah commit. Jika Hermes hanya melihat hasil COMMIT
lalu membuat antrean lokal, ada celah crash sebelum enqueue; tambahkan pembaca
perubahan/pemulihan persisten agar persetujuan baru tidak hilang. Tanpa dukungan
idempotensi/referensi kirim dari gateway, jangan menjanjikan exactly-once ketika
WhatsApp menerima pesan tetapi respons sukses tidak sempat tersimpan.

Uji dengan pengiriman tiruan: dua worker dan perintah ulang tidak mengirim dua
kali; persetujuan Pagi tidak melaporkan anak yang belum disetujui; Akhir dapat
melewati tengah malam; penerimaan kedua mempunyai kunci berbeda; timeout tetap
UNKNOWN; kegagalan kirim mempertahankan persetujuan serta penguncian angka.
Jangan mengirim ulang riwayat lama saat pemasangan.

## Perbaikan ledger `value too long for type character(1)`

Diagnosis server pada 25 November 2026 menunjukkan
`public.kualitas_minyak_laporan_pengiriman.kualitas_minyak_id` bertipe
`character(1)`, sedangkan `public.kualitas_minyak.kualitas_minyak_id` bertipe
`character(36)`. Penyebabnya adalah deklarasi helper
`kualitas_minyak_id character NOT NULL`. Dalam PostgreSQL, `character` tanpa
panjang berarti `character(1)`.

Terapkan [patch SQL khusus ledger](../../database/sql/2026_11_25_fix_kualitas_minyak_laporan_pengiriman_id.sql)
pada database `spbu` yang sama. Patch membatasi perubahan pada kolom tersebut,
mempertahankan indeks/status/payload yang ada, dan melewati perubahan jika
kolom sudah `character(36)`. Skema yang berbeda menghentikan transaksi.
Jangan menjalankan seluruh helper `kualitas_minyak_report_delivery.sql` untuk
memigrasi: selain DDL, helper itu memuat INSERT berparameter. `CREATE TABLE IF
NOT EXISTS` juga tidak memperbaiki tipe tabel yang sudah ada.

Pada server Hermes, ubah deklarasi dalam
`/root/.hermes/skills/spbu/spbu-kualitas-minyak/references/kualitas_minyak_report_delivery.sql`
menjadi `kualitas_minyak_id character(36) NOT NULL`. Simpan backup sebelum
mengedit. Repositori ini tidak mempunyai salinan lengkap helper dispatcher
server; jangan menggantinya dengan skema/dispatcher yang ditebak.

Setelah patch, pulihkan hanya laporan gagal `KM-20261118-4571BD`, tahap PAGI,
ke `120363431240237632@g.us`. Gunakan UUID formulir dari pemetaan kode yang
sudah dibuktikan pada persetujuan tersebut. Jangan mengirim kode KM sebagai
`--form`, memilih ulang record dari tanggal/dombak, atau mengulang persetujuan.
Baca ulang persetujuan dan ledger sebelum menjalankan dispatcher yang sudah
terpasang. `SENT` tidak dikirim ulang; `SENDING`/`UNKNOWN` harus direkonsiliasi
dengan bukti gateway. Retry hanya jika belum pernah dikirim sudah dipastikan.
Jangan menghapus ledger/status untuk menghindari deduplikasi. Pelebaran kolom
tidak memulihkan ID yang mungkin pernah terpotong oleh cast di luar patch.

Rujukan: [tipe karakter PostgreSQL](https://www.postgresql.org/docs/15/datatype-character.html).

## Contoh isi laporan

Angka, nama, waktu, kode, dan ID berikut hanya contoh tampilan, bukan data yang
harus dikirim:

```text
LAPORAN KUALITAS MINYAK — DISETUJUI
SPBU: 2434520
Dombak: DM2-PL (Lama)
Produk: Pertalite
Tahap: PAGI
Tanggal formulir: 18-11-2026
Pengukuran: 18-11-2026 06:00 WIB

Density observed: 0,7260 g/cm³
Suhu: 31 °C
Density standar 15 °C (ASTM): 0,7389 g/cm³
Tinggi air: 0 cm

Operator: [nama pencatat]
Disetujui: [nama Admin/Manajer]
Waktu persetujuan: 18-11-2026 06:10 WIB
Referensi: [kode] | km:[ID formulir]:PAGI
Status: DISETUJUI — pemeriksaan ini dikunci
```

Referensi resmi: [CLI Hermes send](https://hermes-agent.nousresearch.com/docs/guides/pipe-script-output),
[bridge WhatsApp dan profil](https://hermes-agent.nousresearch.com/docs/user-guide/messaging/whatsapp).
