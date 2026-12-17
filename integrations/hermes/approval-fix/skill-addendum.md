
<!-- km-approval-fix-v2 -->
## Pelaksanaan verifikasi backend (patch KM approval v2)

Bagian ini menggantikan petunjuk pelaksanaan helper pada patch v1:

1. Lookup otorisasi terhadap identitas pengirim event asli adalah langkah untuk
   memperoleh status akun/jabatan. Jangan mensyaratkan role/is_aktif sudah ada
   di metadata, atau hasil verifikasi sudah ada sebelum memanggil verifier itu
   sendiri. Akses data operasional tetap memerlukan hasil verifikasi yang sah.
2. Pencatatan boleh oleh Operator, Admin, atau Manajer. Persetujuan hanya Admin
   atau Manajer. Jangan menjadikan izin Operator sebagai gerbang semua perintah.
   Koreksi tetap mengikuti kepemilikan record/izin Admin-Manajer dan kunci tahap.
3. Ambil sender_id, chat_id, dan message_id dari satu event asli yang sedang
   diproses. Jangan mengambil dari caption, kode KM, pemilik sesi/draft, atau
   tebakan. Helper CLI tidak mengautentikasi argumen; adapter wajib mengikatnya
   ke event yang tepercaya. Tidak ada fallback nomor Admin atau session key.
4. Pada giliran WhatsApp, panggil `scripts/check_km_approval.py --from-runtime`
   tanpa meneruskan argumen identitas dari model. Checker membaca ekspor runtime
   proses tool sendiri dan memeriksa kontrak source adapter yang terpasang.
   Pada adapter lama yang terbukti mengisi ContextVar dari event, USER_ID adalah
   sumber pengirim yang dipakai; ketiadaan ACTOR_ID tidak menghilangkan identitas.
   Pada adapter yang mendukung ACTOR_ID, pelaku kosong tetap ditolak tanpa
   fallback ke rute sesi. MESSAGE_ID boleh kosong jika gateway tidak menyediakannya.
   Jangan mengarang ID atau membaca nomor dari session key.
5. Helper menggabungkan resolver dan psql READ ONLY pada container `pgsql-main`,
   database `spbu`. Ia tidak menyetujui/mengubah record atau mengirim WhatsApp.
   Config container, database, dan direktori sesi hanya diubah pengelola.
6. Helper SQL dalam patch adalah script psql dengan `:'nama_parameter'` dan
   menghasilkan SATU kolom JSON `hasil`. Jangan meneruskannya tanpa adaptasi ke
   driver SQL dengan sintaks parameter berbeda. Jangan membaca baris jabatan
   pertama sebagai keputusan. Semua jabatan diperiksa bersama; role dicocokkan
   tepat dengan trim/huruf kecil; satu member dan satu userlogin wajib unik.
7. Untuk SETUJUI, hasil harus `status=VERIFIED`, `backend_checked=true`, dan
   `boleh_menyetujui=true`, serta asal event terbukti oleh adapter. Field
   `event_origin_attested_by_this_helper=false` menjelaskan bahwa helper lookup
   tidak membuktikan asal argumen CLI; bukti event tetap berasal dari adapter.
   Nilai ini tidak menyatakan bahwa bukti adapter yang sah otomatis tidak valid.
   Jalur runtime juga memuat runtime_context_checked=true dan nama field
   runtime_sender_field yang dipakai setelah kontrak adapter diperiksa.
8. Jika metadata belum tersedia, laporkan `EVENT_CONTEXT_MISSING`. Jika helper
   belum dipanggil, jangan mengarang hasil. Jika tool tidak tersedia, laporkan
   `TOOL_UNAVAILABLE`. Jika pemetaan/DB gagal, tampilkan kode aktual beserta pesan
   ringkas. Jangan mengganti semua error dengan akun tidak terdaftar/nonaktif.
9. Setelah verifier berhasil dan operasi persetujuan nyata berhasil COMMIT,
   baca ulang tahap, pertahankan penguncian, dan gunakan ledger laporan yang
   sudah ada. Verifier ini sendiri bukan operasi persetujuan. Cek izin/status
   lagi dalam transaksi operasi tulis; hasil lookup lama tidak boleh menjadi
   satu-satunya dasar UPDATE bebas. Jangan melakukan UPDATE percobaan saat DIAG.
10. Jangan tampilkan nomor/JID mentah atau berkas pemetaan pada grup. Balasan
    diagnosis cukup memakai nomor tersamarkan, kode status, dan hasil izin.
    Restart/edisi skill tidak menjamin jalur metadata gateway telah diperbaiki;
    uji nyata tetap harus memakai event pengirim yang asli dan hasil tool.

### KM DIAG — diagnosis akun pengirim, tanpa persetujuan

`KM DIAG kode=<referensi>` adalah kontrak pesan khusus skill ini, bukan perintah
bawaan Hermes. Gunakan identitas event pesan DIAG yang sedang diproses, bukan
identitas dari permintaan persetujuan lama atau teks diagnosis pengelola.
Kode hanya konteks percakapan; jangan meneruskannya sebagai argumen checker.

Jalankan `scripts/check_km_approval.py --from-runtime` melalui terminal tool
pada giliran WhatsApp yang sedang diproses, bukan shell SSH biasa.
Tidak diperlukan role yang sudah diketahui sebelumnya untuk melakukan lookup
otorisasi terhadap pengirim event itu sendiri. Jangan sengaja mengosongkan
sender/chat hanya karena ACTOR_ID atau MESSAGE_ID tidak tersedia; checker akan
memeriksa sumber identitas versi adapter secara langsung. Jika runtime memang
tidak menyediakan pengirim/grup yang sah, checker mengembalikan error terstruktur
tanpa membaca database. Jika error itu muncul, jalankan juga
`scripts/diagnose_km_runtime.py` melalui terminal tool pada giliran WhatsApp itu
untuk mencatat keberadaan field yang diekspor. Hasil kosong hanya membuktikan
ekspor proses anak kosong; telusuri adapter sebelum menyimpulkan event kosong.

Balas JSON/status tool sebenarnya yang sudah menyamarkan nomor, atau error tool
sebenarnya. Jika tidak ada tool terminal pada sesi ini, nyatakan `TOOL_UNAVAILABLE`
dan jangan mengaku checker dijalankan. DIAG tidak boleh melakukan UPDATE atau
mengirim laporan. Setelah DIAG berhasil, SETUJUI adalah pesan terpisah dan wajib
diverifikasi kembali dengan identitas event SETUJUI yang baru.
