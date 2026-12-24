# Panduan APK UAT — SPBU 24.345.20

## Tentang APK ini

| | |
|---|---|
| Nama aplikasi | **SPBU 24.345.20** |
| Package | `id.spbubernah.monitoring` |
| Backend | `https://spbu.cloud` (tertanam di dalam APK, dari `.env.production`) |
| Tipe build | `release` **ditandatangani kunci debug** — bukan rilis produksi |
| Kebutuhan tester | Hanya koneksi internet. **Tidak** perlu Metro/laptop developer |
| Berkas | `mobile/dist/SPBU-24.345.20-1.1.6-uat.apk` — 58,6 MB |
| Arsitektur | `arm64-v8a` + `armeabi-v7a` (semua HP Android; kode emulator x86 dibuang) |
| versionCode | 17 (versionName 1.1.6) |

### Kenapa bukan APK debug?

APK *debug* tidak memuat kode JavaScript di dalamnya — ia mengunduhnya dari
Metro (server pengembangan di laptop) setiap kali dibuka. Diberikan ke tester,
aplikasinya hanya menampilkan layar merah "Could not connect to development
server".

APK ini memakai varian `release` supaya JavaScript ikut terbungkus, tetapi
**ditandatangani dengan kunci debug bawaan** — jadi tetap bukan rilis produksi:
tidak untuk Play Store, dan tidak memakai keystore rahasia apa pun.

## Cara memasang (untuk tester)

1. Unduh `app-release.apk` ke ponsel Android.
2. Buka berkasnya. Android akan meminta izin **"Install unknown apps"** —
   izinkan untuk aplikasi yang dipakai membuka berkas (Files/Chrome/WhatsApp).
3. Bila muncul peringatan Play Protect, pilih **"Install anyway"**. Ini wajar
   untuk aplikasi di luar Play Store.
4. Masuk dengan **username & password pegawai** (bukan email).

Minimal Android 7.0. Aplikasi meminta izin **kamera** (QR absensi & foto) dan
**lokasi** saat fitur absensi dipakai.

## Yang bisa diuji

| Modul | Cakupan |
|---|---|
| Beranda | Ringkasan shift, jadwal hari ini, notifikasi, angka operasional (PJ/direksi) |
| Jadwal & Absensi | Daftar jadwal, absen masuk (scan QR + selfie + GPS), absen pulang |
| Procurement | Kitir → Perencanaan → MS2 → Pembayaran → Pengiriman → Validasi Penerimaan → Penerimaan Minyak |
| Kelola Data *(khusus Penanggung Jawab)* | Master Data (9 resource) & Konfigurasi (7 resource) |
| Profil | Data pegawai, ganti foto, ganti password |

Tab **Kelola** hanya muncul untuk pegawai berlevel *Penanggung Jawab*.

## Alamat backend saat build

Ada dua berkas env, sengaja dipisah:

| Berkas | Dipakai kapan | Isi |
|---|---|---|
| `.env` | Expo Go / dev build | `https://spbu.cloud` atau alamat lokal yang diatur manual |
| `.env.production` | **otomatis saat build rilis** (`expo export`, `gradlew assembleRelease`) | `https://spbu.cloud` |

`.env.production` menimpa `.env` pada build produksi, jadi mengubah `.env`
untuk keperluan lokal **tidak lagi berisiko** membuat APK UAT menunjuk ke
localhost. Setelah build, selalu pastikan lagi:

```bash
unzip -p android/app/build/outputs/apk/release/app-release.apk \
  assets/index.android.bundle | grep -ao 'https://spbu\.cloud' | head -1
```

> Task bundling Gradle bisa ter-cache dan diam-diam memakai bundel lama. Bila
> URL-nya salah, hapus dulu keluarannya lalu build ulang:
> `rm -rf android/app/build/generated/assets/react android/app/build/intermediates/assets`
> (jangan pakai `gradlew clean` — task clean native `.cxx` sering gagal).

## Hak akses per jabatan

Menu yang tampil menyesuaikan **jabatan** pegawai (bukan level):

| Jabatan | Tab yang muncul |
|---|---|
| Direktur Utama, Direktur, Komisaris, Admin, Manajer | Beranda · Jadwal · **Procurement** · **Persediaan** · **Kelola** · Profil |

Khusus pegawai di **Divisi "Top Manajemen"** (Direktur Utama, Direktur,
Komisaris) menu **Jadwal tidak ditampilkan** — mereka stakeholder, tidak
menjalani jadwal kerja maupun absensi. Beranda mereka juga tidak menampilkan
kartu shift berjalan, jadwal hari ini, dan statistik "Belum absen".
Admin & Manajer berada di divisi Operasional, jadi jadwalnya tetap ada.
| Jabatan lain (Operator, Security, Supervisor, …) | Beranda · Jadwal · Profil |

Tab yang tidak berhak **tidak ditampilkan**, dan server juga menolak
endpoint-nya dengan 403 — jadi tidak bisa ditembus meski URL-nya diketahui.

Kalau tester merasa menunya kurang, periksa jabatannya di
**Kelola → Pegawai** (harus dibuka oleh akun berakses penuh). Satu pegawai
boleh punya lebih dari satu jabatan; cukup salah satunya masuk daftar di atas.

## Pengujian nomor darurat pegawai

1. Buka **Kelola → Pegawai**, ubah satu pegawai, isi **No. HP Darurat** dan **No. WhatsApp Darurat**, lalu simpan.
2. Pastikan kedua nomor tampil di detail pegawai, dan di **Profil** saat pegawai itu masuk.
3. Isi nomor dengan tanda hubung, misalnya `0812-3456`. Pastikan isian ditandai merah.
4. Kosongkan kedua nomor lalu simpan. Pastikan detail menampilkan `-`.

## Pengujian tema

1. Saat pertama kali masuk, pastikan **Sistem** mengikuti mode terang atau gelap perangkat.
2. Isi username dan ganti tema. Pastikan isian tetap ada dan tombol mudah dibaca.
3. Pilih **Gelap** di Profil atau Akun. Periksa tab, grafik, formulir, dialog tanggal dan validasi foto.
4. Tutup dan buka kembali aplikasi. Pastikan pilihan tersimpan. Ulangi dengan **Terang**.
5. Kembali ke **Sistem**, ubah tampilan perangkat, dan periksa perubahan saat kembali ke aplikasi.

## Pengujian isian angka

1. Buka **Pengadaan → Pembayaran**, buat pembayaran baru, dan ketik `1500000` pada **Total Setoran**. Pastikan tampil `1.500.000`.
2. Sisipkan dan hapus angka di tengah. Pastikan kursor tetap di tempatnya dan titik ribuan menyesuaikan.
3. Ketik `1250,5`. Pastikan tampil `1.250,5` dan desimalnya tidak hilang.
4. Buka **Ubah Pajak Pembelian**. Pastikan nominal tampil tanpa angka di belakang koma. Ketuk isiannya: desimalnya muncul bila nilainya memang punya desimal.
5. Simpan tanpa mengubah apa pun. Pastikan total di halaman detail tidak berubah.
6. Pastikan persen pajak, suhu, density, dan tinggi tetap menampilkan desimal, misalnya `0,25`.
7. Pastikan No. HP, NIK, dan nomor rekening tidak diberi titik ribuan.
8. Buka daftar dan detail Pembelian, Pembayaran, dan Monitoring Stok. Pastikan nominal dan liter tidak lagi menampilkan 6 angka di belakang koma.
9. Buka Jadwal, Setoran, Laporan, Buku Besar, dan Jurnal Umum. Pastikan saringan awalnya tanggal 1 sampai tanggal terakhir bulan ini.

## Pengujian tampilan form

Tampilan form baru tersedia mulai APK 1.1.6.

1. Buka beberapa form (mis. Stok Transfer, Penerimaan, Pegawai) di ponsel dan
   tablet, tema terang dan gelap. Kartu muncul berurutan, lalu diam.
2. Isi satu per satu. Batang kemajuan bertambah tiap isian wajib terisi dan
   berhenti di "Semua isian wajib sudah terisi".
3. Ketuk isian paling bawah. Isian itu harus tetap terlihat di atas papan ketik.
4. Buka pilihan yang panjang (mis. tinggi dombak), ketik di kotak Cari, pilih
   hasilnya. Tutup juga dengan mengetuk area gelap dan tombol kembali Android.
5. Kirim form yang salah isi. Pesan galat muncul tepat di atas tombol simpan.
6. Tablet direbahkan: ringkasan form menetap di kiri saat isian digulir.
7. Aktifkan "Hapus animasi" / "Kurangi Gerakan" di setelan perangkat, lalu buka
   ulang form. Isinya langsung tampil tanpa animasi.

## Pengujian tablet

Tata letak tablet aktif bila sisi terpendek layar minimal 600 dp. Ponsel, termasuk saat dimiringkan, tetap memakai tata letak ponsel.

1. Buka aplikasi di tablet. Pastikan menu utama berada di sisi kiri dan semua labelnya terbaca.
2. Buka Setoran, Pegawai, dan Jadwal. Pastikan kartu tersusun lebih dari satu kolom bila layarnya cukup lebar. Tablet 7 inci tegak tetap satu kolom.
3. Buka detail Pembayaran dan Pengiriman. Pastikan rincian tampil dalam dua panel dan tidak ada nominal atau status yang terpotong.
4. Buka formulir Pegawai. Isi beberapa kolom, putar tablet, dan pastikan isian tidak hilang.
5. Buka satu pilihan, misalnya Status Pegawai. Pastikan dialog muncul di tengah dan tertutup saat area luarnya diketuk.
6. Ulangi dengan tema **Gelap** dan dengan keyboard terbuka.
7. Di iPad, coba Split View bila tersedia. Pada lebar sempit aplikasi kembali ke tata letak ponsel.
8. Buka aplikasi di ponsel. Pastikan menu tetap di bawah dan isinya satu kolom.

Sebagian tablet Android lama tetap tegak saat diputar. Itu sesuai pengaturan aplikasi.

## Catatan tampilan: Android edge-to-edge

Aplikasi digambar sampai ke belakang bilah sistem (`navigationBarColor`
transparan, wajib sejak Android 15/targetSdk 35+). Karena itu tab bar bawah
**tidak boleh** memakai `height`/`paddingBottom` tetap — nilainya harus
ditambah `useSafeAreaInsets().bottom`, kalau tidak label Beranda/Jadwal/
Procurement/Profil tertimpa tombol Home/Back/Menu.

Perbaikannya ada di `src/navigation/RootNavigator.js`. Ini berlaku untuk
navigasi 3 tombol maupun navigasi gestur — insets menyesuaikan sendiri.

## Kalau tester tidak bisa login

Di layar login ada tautan **"Tes koneksi ke server"** — tekan itu lebih dulu,
pesannya menyebut penyebabnya. Penyebab tersering:

1. Ponsel tidak punya internet.
2. Akun tidak aktif (`userlogin.is_aktif` = 0) atau belum tertaut ke data pegawai.
3. Server sedang tidak melayani `/api/v1` — cek cepat dari peramban mana pun:
   <https://spbu.cloud/api/v1/ping> harus menampilkan
   `{"status":true,...}`.

## Membuat IPA untuk iPad/iPhone (AltServer)

1. Di GitHub, buka **Actions → Build iOS IPA (AltServer) → Run workflow**.
2. Setelah selesai, unduh artefak **SPBU-ipa** di halaman hasil, lalu ekstrak
   ZIP-nya untuk mendapatkan `SPBU-<versi>.ipa`. Artefak dihapus setelah 7 hari.
3. Pasang lewat AltServer: tahan **Option**, klik ikonnya, pilih **Sideload .ipa…**.

Workflow ada di `.github/workflows/ios-ipa.yml`, hanya berjalan manual, dan
terpisah dari build Docker ke GHCR. IPA belum ditandatangani; AltServer
menandatanganinya dengan Apple ID Anda. Dengan Apple ID gratis, aplikasi perlu
diperbarui setiap 7 hari.

## Membangun ulang APK

Diperlukan JDK 17 (bukan 25 — Gradle belum mendukungnya) dan Android SDK.

```bash
cd mobile
# alamat produksi diambil dari .env.production — .env bebas dipakai untuk lokal
export JAVA_HOME=$(/usr/libexec/java_home -v 17)
export ANDROID_HOME=$HOME/Library/Android/sdk

npx expo prebuild --clean --platform android   # hanya bila app.json berubah
# hanya ABI ponsel — tanpa flag ini APK membengkak jadi ~99 MB karena
# ikut membawa kode emulator x86/x86_64
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a
```

Hasil: `android/app/build/outputs/apk/release/app-release.apk`
(disalin ke `mobile/dist/` untuk dibagikan; folder itu diabaikan git)

> Menaikkan versi: ubah `expo.version` di `app.json`, lalu prebuild ulang.
> Android menolak memasang APK dengan `versionCode` lebih rendah dari yang
> sudah terpasang.

## Sebelum membagikan — verifikasi sekali

Lakukan **satu login sungguhan** dari APK ini sebelum dibagikan ke banyak
tester. Alasannya: dua migrasi mobile
(`2026_08_13_000001` dan `2026_08_13_000002`) menyiapkan tabel
`personal_access_tokens` untuk menyimpan token. Login yang *gagal* tidak
menyentuh tabel itu, jadi respons 422 tidak membuktikan migrasi sudah jalan —
hanya login yang *berhasil* yang membuktikannya.

Bila login sukses berujung error 500, jalankan di server:

```bash
php artisan migrate --path=database/migrations/2026_08_13_000001_alter_personal_access_tokens_tokenable_id_to_string.php
php artisan migrate --path=database/migrations/2026_08_13_000002_repair_bigint_id_sequences.php
```

## Sebelum benar-benar produksi

- [ ] Buat keystore rilis sendiri dan tanda tangani dengan itu
      (`android/app/build.gradle` saat ini memakai `signingConfigs.debug`).
- [ ] Aktifkan minify/shrink untuk memperkecil ukuran.
- [ ] Tinjau kembali otorisasi API — di luar modul Kelola Data, endpoint hanya
      dijaga autentikasi (lihat ARCHITECTURE.md §5).

## Pengujian pengadaan dan bukti penerimaan

Gunakan akun dan dokumen uji. Periksa izin di tab Mobile pada Konfigurasi → Role & Permission.

1. Tambahkan alokasi subsidi di Kitir. Coba rencanakan melebihi sisa, kemudian simpan volume yang valid. Uji produk nonsubsidi tanpa Kitir.
2. Setujui rencana. Pilih shift setiap produk di MS2, buat kode SMS, lalu lanjutkan ke pembayaran.
3. Di detail Pembayaran, matikan satu produk. Pastikan tagihan dan kode SMS MS2 berubah, produk terakhir tidak bisa dimatikan, dan produk yang dibatalkan tidak muncul di antrean pengiriman.
4. Konfirmasi Admin memakai akun Administrasi, Direktur, Manajer, Supervisor, atau Super Admin; konfirmasi Top Manajemen memakai akun Komisaris, Direktur Utama, atau Super Admin. Pastikan tombol Top tidak muncul untuk Direktur. Periksa antrean pengiriman setelah konfirmasi kedua. Aturan yang sama berlaku di pengiriman dan di persetujuan detail Setoran.
5. Bagi produk ke truk. Isi satu atau beberapa nama supir dan pastikan tampil di detail pengiriman. Unggah LO per muatan. Pastikan pengiriman belum bisa diselesaikan sebelum kedua konfirmasi.
6. Pilih LO dari Validasi Penerimaan. Uji kamera, galeri, catatan saja setelah foto ada, penggantian foto dan koneksi terputus. Periksa bukti yang sama dari web.
7. Pastikan foto opsional tidak menghalangi penerimaan. Foto wajib untuk satu LO tidak boleh membuka LO lain.
8. Uji Tolak, Lihat dan Kelola secara terpisah. Petugas dengan Kelola Validasi dan Tolak Penerimaan dapat mengunggah foto tanpa mengakses bongkar.
9. Sesudah penerimaan, buka pengiriman yang selesai. Arsip hanya dapat dibaca.
