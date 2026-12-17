# Patch helper persetujuan KM v2: pembacaan runtime langsung

Target yang dibagikan pengelola:

- Hermes v0.20.4 pada `/usr/local/lib/hermes-agent`.
- Skill `/root/.hermes/skills/spbu/spbu-kualitas-minyak`.
- Sesi bridge `/root/.hermes/whatsapp/session`.
- Database `spbu` pada container `pgsql-main`.
- Grup pencatatan `120363434468100096@g.us`, SPBU 2434520.

## Perubahan

Resolver lama hanya mencari berkas nomor-ke-LID dan melewatkan format reverse.
Resolver pengganti membaca kedua arah, mendukung penanda perangkat pada JID,
JSON ber-BOM, dan mendeduplikasi dua bukti untuk nomor yang sama. Ia menolak
pemetaan ambigu, rusak/tidak dapat dibaca, sender grup, dan nomor yang ditebak
dari angka LID. Direktori sesi tetap eksplisit; tidak mencari profil lain.

Query persetujuan lama mengembalikan izin per baris jabatan, sehingga satu akun
Operator+Admin dapat menghasilkan `false` dan `true` pada baris berbeda. Patch
menghasilkan satu keputusan setelah memeriksa seluruh jabatan. Pencocokan role
menjadi tepat (trim + huruf kecil); `Nonadmin`/`Superadmin` tidak memperoleh
hak dari substring `admin`. Satu member dan satu userlogin non-deleted harus
unik, termasuk ketika hanya satu dari beberapa akun berstatus aktif.

Status aktif menerima `1`, `t`, atau `true`, sesuai representasi boolean database.
Pencatatan diizinkan untuk Operator/Admin/Manajer; persetujuan Admin/Manajer.
Semua role yang dipakai harus aktif dan tidak soft-delete. Query kosong/gagal,
akun tidak ditemukan, akun nonaktif, dan role tidak diizinkan mempunyai status
berbeda. Query selalu mengembalikan satu JSON, termasuk saat tidak cocok.

`scripts/check_km_approval.py` menjalankan resolver dan lookup melalui Docker +
psql dengan `default_transaction_read_only=on`. Hasil terminal menyamarkan nomor.
Helper tidak mengubah persetujuan, mencatat pengukuran, atau mengirim laporan.

Probe server menunjukkan `PLATFORM=whatsapp`, grup yang sesuai, dan `USER_ID`
berupa LID tersedia, tetapi pemanggilan checker v1 sengaja tidak meneruskannya.
V2 mengatasi celah ini: checker membaca runtime sendiri. `km_runtime.py`
memeriksa source adapter terpasang secara statis (AST), tanpa mengimpor atau
menjalankan source Hermes. Untuk adapter lama, ia memeriksa deklarasi ContextVar
USER_ID, penyetelan per task, pengisian dari `context.source.user_id`, serta alur
event-source -> konteks -> ekspor. Ketiadaan ACTOR_ID pada adapter lama yang
lolos pemeriksaan tidak menjadi alasan menolak USER_ID yang tersedia.

Pada adapter yang mendefinisikan ACTOR_ID, field itu dipakai dan nilai kosong
tidak diganti dengan pemilik sesi. Proses CLI/cron, grup berbeda, kontrak source
yang tidak dikenali, atau metadata kosong ditolak secara terstruktur.
MESSAGE_ID tetap opsional. Tidak ada parsing session key atau nomor Admin tetap.

**Kontrak SQL berubah menjadi script psql**, memakai `:'parameter'` dan satu
kolom JSON `hasil`. Gunakan checker baru atau psql. Jangan meneruskan script ini
ke driver named-parameter lain tanpa adaptasi. Addendum skill menjelaskan
kontrak ini serta menghindari syarat melingkar: lookup akun/jabatan harus dapat
dijalankan terhadap identitas event asli untuk memperoleh hasil verifikasi,
tanpa menuntut role/is_aktif sudah tersedia di metadata terlebih dahulu.

## Pemasangan di mesin Hermes

Salin folder paket ini ke `/root/km-approval-fix-runtime-v2`, atau ekstrak arsip paket
ke `/root`. Jika memakai arsip yang sudah disalin ke server:

```bash
python3 -m zipfile -e /root/spbu-km-approval-fix-runtime-v2-20261118.zip /root
python3 /root/km-approval-fix-runtime-v2/install.py
python3 /root/km-approval-fix-runtime-v2/install.py --apply
```

Perintah tanpa `--apply` hanya menampilkan rencana. Installer memeriksa nama
skill, menyimpan file lama, mengganti helper, dan menambah instruksi pelaksanaan.
Ia mempertahankan bagian lain pada skill, termasuk laporan dan pencatatan.
Backup berada di `/root/.hermes/backups/spbu-kualitas-minyak/<waktu>-<kode>` dan
dicetak sebagai `BACKUP=...`. Berkas yang baru dibuat tercatat pada
`CREATED_FILES.txt`. Jika pemasangan gagal di tengah, installer mencoba
memulihkan file yang diubah. Menjalankan ulang patch yang sama tidak menambah
instruksi atau backup kedua. Jika v1 sudah terpasang, v2 menambah petunjuk yang
secara eksplisit menggantikan petunjuk pelaksanaan v1 dan membackup helper v1.

Installer tidak menjalankan migrasi/UPDATE database, mengedit `.env`, menyentuh
kredensial WA, merestart layanan, atau mengirim pesan. SQL di paket ini adalah
helper baca, bukan file migrasi yang perlu diimpor ke database SPBU.

Jika diperlukan rollback, pulihkan file yang tersimpan dari folder `BACKUP`
ke path relatif yang sama pada skill, lalu hapus hanya berkas baru yang
tercantum dalam `CREATED_FILES.txt`. Jangan menimpa file lain yang tidak termasuk
patch. Gunakan backup dari pemasangan yang hendak dibatalkan.

## Uji baca setelah terpasang

### Hotfix untuk `LEGACY_BINDING_UNCONFIRMED` pada v2

Source server yang dibagikan pengelola mengekspor pengirim dengan:

```python
user_id=str(context.source.user_id) if context.source.user_id else ""
```

Guard v2 awal hanya mengenali atribut langsung atau `or ""`; akibatnya bentuk
konversi string yang sah ini ditolak sebelum lookup akun. Reader di repositori
sudah diperbaiki dan kasus tersebut tercakup pengujian regresi.

Source lengkap juga menunjukkan alur dua fungsi: `_handle_message` mengambil
`event.source`, lalu memanggil `_handle_message_with_agent(event, source, ...)`
untuk membangun dan mengekspor konteks. Guard awal mengharuskan semua langkah
ada dalam satu fungsi. Reader kini juga memeriksa penerusan event/source yang
sama pada kedua fungsi, termasuk posisi/keyword argumen dan penggantian source
atau konteks yang tidak sah.

Diagnosis rinci server menemukan satu penyesuaian lain sebelum konteks dibuat:
`source = dataclasses.replace(source, thread_id=recovered)`. Ini pemulihan
thread pada salinan source yang sama. Reader kini mengenali perubahan
`thread_id` itu dan menelusuri rangkaian assignment; perubahan `user_id`,
`chat_id`, `platform`, keyword dinamis, atau sumber lain tetap ditolak.

Untuk server yang sudah memasang v2, cukup salin
[patch_runtime_thread_recovery.py](../patch_runtime_thread_recovery.py) ke `/root/`,
lalu jalankan pada terminal server:

```bash
python3 /root/patch_runtime_thread_recovery.py --apply
```

JSON hotfix ini mencetak `hotfix=KM_RUNTIME_THREAD_RECOVERY_20261118`,
`hotfix_file`, dan `hotfix_sha256` secara otomatis. Sertakan identitas tersebut
bersama hasil pemeriksaan jika membagikan output. Hotfix mencakup koreksi format
string dan alur dua metode juga; gunakan file ini untuk source server yang
memuat pemulihan thread tersebut.

Hotfix memeriksa kontrak source server memakai fungsi pengenal yang diperbaiki
SEBELUM menulis file. Fungsi pengenal pada `km_runtime.py` diganti bersama agar
kedua bentuk source di atas dikenali. Hotfix ini mencakup koreksi konversi
string; tidak perlu memasang hotfix konversi string secara terpisah.
Status `PATCH_APPLIED` berarti backup sudah dibuat dan kelima pemeriksaan cocok;
`ALREADY_PATCHED` berarti perubahan identik sudah ada. Jika muncul
`CONTRACT_STILL_UNRECOGNIZED`, tidak ada file ditulis; JSON menunjukkan
`adapter_checks_before` dan `adapter_checks_after` yang perlu diperiksa.
Tidak perlu mengulang diagnosis WhatsApp sampai pemeriksaan source ini berhasil.
Perintah tanpa `--apply` hanya menampilkan hasil pemeriksaan dan rencana.

### Diagnosis melalui pesan asli

Minta Hermes membaca ulang `SKILL.md`, kemudian jalankan satu DIAG dari pesan
WhatsApp asli. Dari akun Admin/Manajer di grup pencatatan, mention nomor bot
dan kirim:

```text
@Hermes KM DIAG kode=KM-20261118-4571BD

Baca ulang skill dari file dan jalankan checker dengan --from-runtime.
```

Ini kontrak pesan pada skill yang diperbarui, bukan perintah bawaan Hermes.
DIAG memverifikasi akun pelaku pesan DIAG yang baru dan tidak menyetujui data.
Kode tersebut hanya konteks diagnosis. Jalankan tool ini pada giliran WhatsApp
asli; identitas diambil secara internal oleh checker:

```bash
python3 /root/.hermes/skills/spbu/spbu-kualitas-minyak/scripts/check_km_approval.py --from-runtime
```

Jangan menambahkan --sender-id/--chat-id/--message-id pada mode runtime; sumber
yang bercampur ditolak. Mode argumen eksplisit masih tersedia bagi adapter yang
memang mengikat parameter ke satu event asli, tetapi bukan jalur DIAG grup.
Container/database/sesi opsional adalah konfigurasi pengelola, bukan masukan
anggota grup. Menjalankan --from-runtime pada shell SSH tanpa konteks pesan
memang akan ditolak.

Hasil yang diharapkan untuk Admin/Manajer aktif dan unik:

```json
{
  "status": "VERIFIED",
  "backend_checked": true,
  "runtime_context_checked": true,
  "runtime_sender_field": "HERMES_SESSION_USER_ID",
  "boleh_menyetujui": true,
  "approval_changed": false
}
```

JSON sebenarnya juga memuat akun/jabatan dan nomor tersamarkan untuk diagnosis.
Kode exit `0` hanya ketika lookup memenuhi izin persetujuan. `EVENT_CONTEXT_MISSING`
berarti checker belum menerima identitas event; tidak berarti akun tidak aktif.
`LID_MAPPING_*` memerlukan pemeriksaan sumber pemetaan. `DB_*` menjelaskan masalah
tool/koneksi/query. `ROLE_NOT_ALLOWED` membedakan akun aktif yang bukan penyetuju.
Jika metadata belum tersedia, skill juga memanggil `diagnose_km_runtime.py`
untuk memeriksa ekspor konteks proses anak, tanpa mencetak nomor mentah.
`LEGACY_BINDING_UNCONFIRMED` berarti bentuk source adapter berbeda dari kontrak
yang dikenali; tampilkan fungsi `_set_session_env`, `set_session_vars`, dan
`build_session_context` dari instalasi itu untuk menyesuaikan adapter.
Jangan mematikan guard atau menambah fallback ke pemilik sesi untuk meloloskannya.

Jika lookup sudah berhasil, kembali ke operasi SETUJUI yang mengikat pengirim
terverifikasi dan melakukan pemeriksaan lagi dalam transaksi/kunci baris.
Penguncian dan deduplikasi harus tetap berlaku. Jangan menganggap checker
sendiri telah menyetujui `KM-20261118-4571BD` atau mengirim laporannya.

## Batas yang masih perlu diperiksa di server

Paket ini **tidak mengganti gateway Hermes**. Jalur runtime memakai ekspor tool
dari gateway dan memeriksa kontrak source yang terpasang. Batas kepercayaannya
adalah proses gateway/tool yang tidak memalsukan ekspor tersebut; environment
yang sengaja dibuat pada shell biasa bukan bukti event WhatsApp. Resolver dan
mode argumen eksplisit tidak membuktikan asal argumen CLI. Tidak ada fallback
ke pemilik sesi tersimpan, session key, atau nomor Admin tetap.
Field `event_origin_attested_by_this_helper=false` pada lookup SQL menjelaskan
bahwa lookup tidak membuktikan asal argumen; konteks gateway dinilai terpisah.

Jika Hermes hanya menjawab penolakan tanpa memanggil checker, hasil lookup belum
ada. Periksa eksekusi tool/skill. Jika runtime masih kosong atau kontraknya tidak
dikenali, periksa penerusan identitas/source gateway yang benar-benar terpasang.
Jangan menyatakan masalah selesai sebelum satu event nyata berhasil diuji.

Pengujian runtime yang dapat diulang tanpa database:

```bash
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s /root/km-approval-fix-runtime-v2/tests -v
```

Pengujian paket dilakukan pada fixture lokal dan PostgreSQL sementara, tanpa
database operasional dan tanpa mengirim WhatsApp. Keberhasilan uji ini belum
merupakan bukti pemasangan atau keberhasilan end-to-end pada server Hermes.

Referensi: [parameter literal psql](https://www.postgresql.org/docs/15/app-psql.html#APP-PSQL-INTERPOLATION),
[dataclasses.replace Python 3.11](https://docs.python.org/3.11/library/dataclasses.html#dataclasses.replace).
