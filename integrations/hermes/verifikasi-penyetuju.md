# Diagnosis identitas penyetuju Kualitas Minyak

Pengelola mengonfirmasi bahwa perintah persetujuan `KM-20261118-4571BD` dikirim
langsung oleh Admin/Manajer di grup pencatatan `120363434468100096@g.us`.
Hermes membalas bahwa nomor pengirim dan status akun/role tidak tersedia pada
metadata sesi. Balasan ini belum membuktikan akun tidak aktif atau tidak berhak;
belum diketahui apakah identitas hilang di gateway, tidak diteruskan helper,
atau hanya tidak ditampilkan kepada model.

Identitas pesan dan kewenangan aplikasi mempunyai sumber berbeda:

| Data | Sumber yang diverifikasi |
| --- | --- |
| Grup, pengirim, message_id | Event WhatsApp asli yang diterima gateway |
| Nomor dari LID | Pemetaan gateway yang terikat pada pengirim event tersebut |
| Akun dan status aktif | `member.no_wa` -> `userlogin.member_id`, `userlogin.is_aktif` |
| Jabatan | `jabatan_member` -> `jabatan.nama_jabatan`, abaikan baris yang sudah soft-delete |
| SPBU | Pemetaan grup pengelola ke SPBU 2434520 |
| Record dan tahap | Pemetaan kode persisten, bukan pembacaan tanggal dari kode |

Nomor operator yang berhasil diverifikasi sebelumnya bukan identitas Admin
penyetuju. Kode KM menunjuk pengukuran, bukan memberikan hak menyetujui.
Admin grup WhatsApp juga tidak otomatis memiliki jabatan Admin di SPBU.

## Jika permintaan diagnosis juga dibalas dengan penolakan umum

Balasan "tetap tidak dapat diproses tanpa verifikasi backend" tanpa hasil tool
belum membuktikan helper atau query dijalankan. Lanjutkan pemeriksaan melalui
terminal mesin yang menjalankan Hermes. Mengulang SETUJUI atau menempelkan
instruksi yang sama belum memberikan bukti baru tentang titik kegagalan.

Jalankan pada terminal host/container Hermes yang sebenarnya, bukan di chat WA
atau container PHP aplikasi:

```bash
hermes --version
hermes gateway status
hermes logs gateway -n 80 --since 15m
```

Gunakan profil yang melayani nomor bot tersebut. Jika profilnya bukan default,
sesuaikan opsi `hermes -p NAMA_PROFIL` setelah nama profil diketahui; jangan
menebak profil atau mengganti default. Untuk penolakan yang lebih lama, sesuaikan
rentang waktu log. Perintah ini membaca status/log; tidak menyetujui pengukuran
dan tidak mengirim WhatsApp. Samarkan nomor serta informasi sensitif sebelum
membagikan hasil. Jangan membagikan isi `.env` atau berkas kredensial sesi WA.

Hasil yang diperlukan adalah versi, status/profil gateway, dan baris log yang
berkaitan dengan penolakan. Jika log hanya menunjukkan balasan model tanpa
query/helper, laporkan bahwa verifikasi backend belum terbukti dijalankan.
Jika tool gagal, simpan error aktual. Jika helper berjalan tetapi aktor kosong,
telusuri metadata event dan penerusannya. Jangan menyimpulkan akun nonaktif
dari kegagalan tool. Tidak adanya detail aktor di log juga bukan bukti event
tidak memilikinya; pencatatan log bisa memang terbatas.

File Markdown/SQL pada repositori aplikasi tidak otomatis memperbarui skill,
adapter, atau tool Hermes di server lain. Pada workspace aplikasi ini belum ada
binary Hermes atau adapter autentikasi WhatsApp yang bisa dijalankan untuk
mereproduksi penolakan tersebut. Jangan mengaku perbaikan server sudah terpasang
hanya karena panduan lokal berubah. Setelah versi/profil dan jalur tool diketahui,
perbaiki komponen server yang benar sebelum mencoba persetujuan lagi.

### Temuan server: Hermes v0.20.4 dan dua lingkup layanan

Hasil yang dibagikan pengelola menunjukkan CLI Hermes `v0.20.4 (2026.8.18)`
terpasang di `/usr/local/lib/hermes-agent`. Layanan **user** aktif dengan PID
gateway `1610158` pada saat diagnosis, dan mempunyai proses anak bridge WhatsApp
port 3000, memakai sesi `/root/.hermes/whatsapp/session`. PID ini bukti snapshot,
bukan nilai yang boleh di-hardcode pada helper. Layanan **system** juga terpasang,
dan pemeriksaan lanjut menunjukkan `MainPID=0`, `inactive/dead`. Saat snapshot
ini hanya unit user yang aktif. Tidak ada bukti dua unit tersebut sedang
berebut sesi. Journal unit user hanya menampilkan pembacaan gambar cache;
belum ada detail verifikasi pengirim atau query persetujuan pada output itu.

Ambil properti kedua unit secara eksplisit, lalu log lengkap unit user yang
terbukti aktif:

```bash
systemctl --user show hermes-gateway.service -p ActiveState -p SubState -p MainPID -p FragmentPath --no-pager
systemctl show hermes-gateway.service -p ActiveState -p SubState -p MainPID -p FragmentPath --no-pager
journalctl --user -u hermes-gateway.service --since '2 hours ago' -n 120 --no-pager -l
```

Semua perintah ini hanya membaca. Gunakan rentang waktu penolakan yang sesuai.
Samarkan nomor/token bila muncul. Output `gateway status` sebelumnya memotong
baris error terminal; error lama juga tidak otomatis menjelaskan penolakan saat
ini. Log tanpa detail tool/aktor belum membuktikan bahwa query tidak dijalankan.

Jika unit system aktif, periksa juga lognya dan identitas konfigurasi/proses
sebelum memilih unit yang akan dipertahankan. Jangan menjalankan saran uninstall
otomatis dari peringatan scope hanya berdasarkan dua unit terpasang. Keputusan
restart/penonaktifan harus mengenai unit dan profil yang terbukti melayani bot.
Peringatan scope ini sendiri bukan alasan mengubah akses Admin/Manajer.

Versi CLI di disk tidak membuktikan versi kode yang sudah dimuat proses gateway
lama. Nama field runtime dari source Hermes terbaru pada bagian berikut adalah
acuan pemeriksaan, bukan jaminan tersedia di instalasi v0.20.4. Periksa source
lokal yang dipakai proses dan error aktual sebelum menyiapkan patch atau update.

### Pemeriksaan tool dan helper setelah scope layanan diketahui

Setelah unit user terbukti aktif dan unit system tidak aktif, lanjutkan ke
skill/helper yang benar-benar terpasang. Tidak perlu mengulang pemeriksaan
service yang sama untuk menebak penyebab penolakan. Cari berkas pada home yang
terlihat dipakai bridge:

```bash
rg --files /root/.hermes/skills | rg 'spbu-kualitas-minyak|kualitas.minyak'
```

Periksa `SKILL.md` dan helper verifikasi yang dirujuknya. Jika helper tidak ada,
laporkan bagian yang belum diimplementasikan; jangan menganggap instruksi AI
sama dengan operasi backend yang tersedia. Sebelum membagikan isi berkas,
samarkan nomor dan hilangkan password/token. Jangan membaca kredensial sesi WA
atau menempelkan `.env` sebagai pengganti source helper.

[diagnose-runtime.py](diagnose-runtime.py) adalah probe baca kecil untuk
mengetahui apakah terminal tool meneruskan beberapa field konteks ke proses
anak. File harus disalin ke mesin Hermes terlebih dahulu, lalu dipanggil dari
terminal tool Hermes ketika pesan WhatsApp yang sedang didiagnosis diproses.
Contoh jika berkas sudah dipasang pada path tersebut:

```bash
python3 /path/ke/diagnose-runtime.py
```

Probe hanya menghasilkan JSON keberadaan/jenis field dan fingerprint pesan;
tidak menampilkan ID/nomor mentah, membaca database, atau menyetujui pengukuran.
`probe_id` berubah pada setiap eksekusi untuk membedakan hasil baru. Menjalankan
probe langsung dari shell SSH biasa tidak menguji konteks giliran WhatsApp.
Field yang tidak diekspor versi tersebut akan kosong. Hasil kosong perlu
ditelusuri pada source/runtime gateway; bukan bukti bahwa pengirim tidak aktif.
Hasil terisi juga bukan bukti otorisasi dan tidak boleh dipakai sebagai pengganti
verifikasi backend atau parameter identitas yang berasal dari adapter.

Simpan stdout atau error terminal yang benar-benar dikembalikan. Jika tool tidak
tersedia pada sesi grup, laporkan `TOOL_UNAVAILABLE`; jika tool belum dipanggil,
jangan mengarang stdout atau mengulangi penolakan persetujuan sebagai diagnosis.
Keberhasilan query backend tetap perlu diperiksa terpisah setelah identitas
tepercaya dapat diikat ke pesan yang tepat.

### Skill server yang sudah dibagikan pengelola

Cuplikan `spbu-kualitas-minyak` versi `0.1.0` menyebut jalur persetujuan berikut:

1. Event asli `KM SETUJUI`: `message_id`, `sender_id`, `chat_id`.
2. `scripts/resolve_km_approval_sender.py` untuk resolusi identitas/LID.
3. `references/spbu_approval_authorization.sql` untuk pemeriksaan penyetuju.
4. `references/spbu_whatsapp_authorization.sql` untuk verifikasi akun umum.

Pengelola kemudian membagikan isi ketiga helper dari path skill di atas.
Source menunjukkan resolver hanya membaca arah nomor-ke-LID dan query persetujuan
menghasilkan satu baris per jabatan. Query umum juga hanya mengizinkan role
Operator mencatat, sedangkan pencocokan nama role memakai substring. Ini cacat
implementasi yang dapat diperbaiki, tetapi belum membuktikan helper sudah dipanggil
atau parameter event diteruskan pada penolakan yang sedang didiagnosis.
Beberapa baris salinan skill berakhir
dengan `>` dan tidak memperlihatkan seluruh instruksi; jangan menganggap tanda
potongan tampilan editor sebagai isi berkas atau menebak bagian yang hilang.

Perintah baca berikut mengumpulkan helper dengan nama berkas dan nomor baris:

```bash
rg --files /root/.hermes/skills -g 'resolve_km_approval_sender.py' -g 'spbu_approval_authorization.sql' -g 'spbu_whatsapp_authorization.sql' | xargs -r -d '\n' rg -n --with-filename '^'
```

Hilangkan password/token dan samarkan nomor sebelum membagikan source. Jika
tidak ada keluaran, periksa keberadaan berkas; jangan mengklaim helper bekerja.
Resolver dan SQL perlu diperiksa bersama agar identitas event, nomor hasil
resolve, status aktif `1`, dan aksi persetujuan tidak tertukar dengan izin
pencatatan. Jangan menjalankan UPDATE percobaan sebagai diagnosis.

Satu ketidaksesuaian yang sudah terlihat adalah aturan "Hanya Operator yang
boleh mencatat". Aplikasi melalui `KualitasMinyakAkses::mencatat()` mengizinkan
Operator, Admin, dan Manajer; persetujuan tetap Admin/Manajer. Koreksi aturan
pencatatan tersebut sesuai aplikasi, tetapi jangan menyimpulkan bahwa aturan
itu merupakan penyebab penolakan SETUJUI sebelum memeriksa implementasi helper.

Paket pengganti dengan installer bercadangan tersedia pada
[approval-fix/README.md](approval-fix/README.md). Paket memperbaiki resolusi,
agregasi keputusan izin, keunikan akun, dan kontrak eksekusi psql; checker baru
melakukan lookup baca saja. Ia tidak memperbaiki/mengarang metadata gateway dan
belum dipasang pada server oleh perubahan repositori ini.

### Hasil DIAG setelah pemasangan v1: USER_ID tersedia, checker menerima kosong

Pengelola membagikan hasil tool `KM_RUNTIME_V1`: platform WhatsApp, grup cocok,
`USER_ID` terisi LID, sedangkan `ACTOR_ID`, `USER_ID_ALT`, dan `MESSAGE_ID` kosong.
Checker v1 menghasilkan `EVENT_CONTEXT_MISSING` karena dipanggil tanpa argumen
sender/chat; v1 memang tidak membaca ekspor runtime itu sendiri. Penolakan ini
belum merupakan hasil lookup akun atau jabatan. Instruksi yang membuat model
mengabaikan USER_ID hanya karena ACTOR_ID kosong terlalu ketat untuk adapter lama.

Source server yang dibagikan menunjukkan ContextVar USER_ID, reset per task,
serta alur event.source -> build_session_context -> _set_session_env. Paket v2
menambahkan `km_runtime.py` yang memeriksa kontrak source terpasang lewat AST,
kemudian membaca field runtime yang sesuai secara internal. Checker sekarang
memakai mode runtime jika dipanggil tanpa argumen identitas; mode eksplisitnya
tetap tersedia untuk adapter lain yang sudah mengikat parameter secara sah.

Perintah melalui terminal tool Hermes pada pesan WhatsApp asli:

```bash
python3 /root/.hermes/skills/spbu/spbu-kualitas-minyak/scripts/check_km_approval.py --from-runtime
```

Pada adapter legacy yang lolos pemeriksaan, `HERMES_SESSION_USER_ID` dipakai
langsung sebagai JID/LID pengirim untuk resolver dan query backend. Tidak ada
parsing session key, pencarian pemilik sesi tersimpan, atau nomor Admin tetap.
Pada adapter yang memang mendukung ACTOR_ID, pelaku kosong tidak boleh diganti
dengan rute USER_ID. MESSAGE_ID tetap opsional; ketiadaannya sendiri tidak
menghilangkan identitas yang tersedia. Keputusan role tetap berasal dari database.

Hasil jalur baru memuat `runtime_context_checked`, `runtime_sender_field`, dan
fingerprint source adapter. `LEGACY_BINDING_UNCONFIRMED` berarti source tidak
sesuai kontrak yang dikenali, bukan akun tidak aktif. Paket v2 dan petunjuk
pemasangan ada pada [approval-fix/README.md](approval-fix/README.md); hasil uji
fixture lokal bukan bukti pemasangan atau keberhasilan lookup di server.

### Hasil source lengkap: guard v2 tidak mengenali konversi string bersyarat

Setelah v2 dipasang, checker mengembalikan `LEGACY_BINDING_UNCONFIRMED` dan belum
membaca database. Pengelola kemudian membagikan fungsi lengkap dari source server.
`set_session_vars` menyetel `_SESSION_USER_ID.set(user_id)`; `_set_session_env`
meneruskan `str(context.source.user_id) if context.source.user_id else ""`;
`build_session_context` membuat `SessionContext(source=source)`.

Bentuk konversi bersyarat ini belum dikenali `_source_value` pada guard v2
awal. Ini cacat kompatibilitas helper, bukan hasil pemeriksaan akun/jabatan.
Reader kini mendukung konversi `str` pada atribut yang sama dan ekspresi
bersyarat dengan sumber yang sama serta fallback kosong; sumber pemilik sesi
lain dan fallback `previous_owner` tetap ditolak.

[Hotfix satu file](patch_runtime_string_export.py) tersedia untuk instalasi v2.
Ia menguji seluruh kontrak source sebelum mengganti satu fungsi pada reader,
membackup file lama, dan menghasilkan rincian pemeriksaan jika masih ada
perbedaan. Tidak ada perubahan database atau pemeriksaan metadata pesan saat
hotfix dijalankan dari SSH. Ulangi DIAG melalui WhatsApp hanya setelah hotfix
menghasilkan `PATCH_APPLIED` atau `ALREADY_PATCHED`.

### Hasil audit berikutnya: alur event diteruskan lewat dua metode

Output hotfix sebelumnya menunjukkan tiga pemeriksaan dasar cocok; koreksi
konversi string membuat pemeriksaan ekspor cocok juga. Pemeriksaan
`event_builds_and_binds_context` masih gagal dan hotfix tidak menulis file.
Pembacaan AST dari server lalu mengonfirmasi:

```text
_handle_message(self, event: MessageEvent)
  source = event.source
  self._handle_message_with_agent(event, source, _quick_key, _run_generation)

_handle_message_with_agent(self, event, source, _quick_key, run_generation)
  context = build_session_context(source, self.config, session_entry)
  self._set_session_env(context)
```

Guard v2 mengharuskan pengambilan source, pembuatan konteks, dan ekspor berada
dalam satu fungsi. Alur dua metode server ini valid tetapi belum dikenali.
Reader sekarang mendukung inline maupun penerusan tersebut, memastikan event
dan source yang sama diteruskan, serta menolak penggantian source/pemilik sesi
atau konteks yang sudah dibangun.

Gunakan [hotfix alur event](patch_runtime_event_forwarding.py) yang mencakup
kedua koreksi pada reader lama. Ia memeriksa lima kondisi pada source server
sebelum mengganti file, membuat backup, dan menampilkan rincian jika masih ada
perbedaan. Ini bukan bypass validasi atau pemeriksaan database. Lookup akun
baru diuji melalui DIAG WhatsApp setelah source cocok dan hotfix terpasang.

### Trace guard: salinan source untuk pemulihan thread

Checksum hotfix gabungan sudah cocok, tetapi pemeriksaan event tetap gagal.
Trace fungsi pada source server menunjukkan satu handler dan satu worker pada
`GatewayRunner`. Worker mengembalikan `false` karena ada assignment sebelum
pembuatan konteks:

```python
source = dataclasses.replace(source, thread_id=recovered)
```

Guard sebelumnya menganggap semua assignment selain `event.source` sebagai
perubahan identitas. Reader kini mengenali salinan source yang sama dengan
tepat satu keyword `thread_id`, serta mengikuti rangkaian assignment agar
salinan thread tidak memulihkan kepercayaan setelah source sempat diganti
dengan pengirim lain. Field identitas/grup dan keyword tak diketahui tetap
tidak diizinkan berubah melalui pengecualian ini.

Gunakan [hotfix pemulihan thread](patch_runtime_thread_recovery.py). Ia memuat
kedua koreksi terdahulu, memeriksa source sebelum menulis, mencadangkan reader,
dan mencetak versi/path/checksum di JSON. `database_checked=false` pada output
hotfix memang benar; lookup backend baru berjalan melalui DIAG WhatsApp sesudah
reader berhasil dipasang. Pengujian pola source dan lookup tiruan tidak
menggantikan verifikasi hasil aktual pada server.

## Instruksi diagnosis untuk kanal pengelola Hermes

```text
Perbaiki verifikasi pelaku persetujuan pada skill spbu-kualitas-minyak dan
helper integrasinya. Mulai dengan diagnosis READ-ONLY, tanpa menyetujui data.

Kasus: KM-20261118-4571BD. Pengelola mengonfirmasi perintah SETUJUI dikirim
langsung oleh Admin/Manajer di grup pencatatan 120363434468100096@g.us,
khusus SPBU 2434520.

1. Jangan mensyaratkan is_aktif atau role SPBU ada pada metadata WhatsApp.
   Metadata dipakai untuk identitas pengirim. Status akun dan jabatan dibaca
   dari database aplikasi, bukan teks chat atau ingatan sesi.

2. Temukan event ASLI pesan SETUJUI yang ditolak, beserta message_id, grup,
   profil gateway, dan pelakunya. Jangan memakai identitas operator pencatat,
   pembuat draft, Admin yang meminta diagnosis, atau pemilik sesi lama.
   Jika pesan aslinya tidak dapat diidentifikasi dengan pasti, laporkan
   ORIGINAL_EVENT_UNAVAILABLE dan minta Admin mengirim ulang dari grup asal.
   Jangan memilih pesan terakhir atau orang pertama dari daftar anggota.

3. Periksa sumber identitas event/runtime tepercaya pada versi Hermes yang
   terpasang. Identitas kosong pada teks prompt tidak membuktikan event kosong.
   Bandingkan identitas event dengan identitas yang diterima helper persetujuan.
   Jika event ada tetapi helper tidak menerimanya, laporkan ACTOR_CONTEXT_MISSING
   dan perbaiki penerusannya; jangan menyebut akun tidak terdaftar.
   Jangan mengekspor identitas statis ke .env untuk semua pengirim.

4. Jika sender berupa @lid, resolve menggunakan identitas alternatif telepon
   pada event atau pemetaan bridge yang terbukti terkait dengan LID itu.
   Jangan sekadar menghapus @lid lalu menganggap angkanya nomor telepon.
   Normalisasikan nomor hasil resolve dan member.no_wa secara konsisten.

5. Query akun pada database spbu: member -> userlogin dan jabatan_member ->
   jabatan. Harus tepat satu akun yang cocok dan tidak soft-delete. Periksa
   seluruh jabatan. Hanya Admin atau Manajer boleh menyetujui. Status aktif
   userlogin aktual tersimpan sebagai 1; gunakan trim/lower pada ::text dan
   nilai ('1','true','t'), bukan is_aktif='Y'. Pertahankan verifikasi peran.
   Jangan mensyaratkan spbu_member.is_aktif atau spbu.is_aktif yang tidak ada.

6. Resolve kode secara persisten ke ID formulir, tahap, dan ID penerimaan bila
   relevan. Cocokkan SPBU record dengan SPBU grup. Jangan mengubah record,
   menandainya disetujui, atau mengirim laporan pada tahap diagnosis.

7. Tampilkan hasil aktual: message_id, profil/grup, sumber identitas runtime,
   jenis sender (LID/phone JID), nomor tersamarkan, bukti sumber pemetaan LID,
   jumlah akun cocok, user_login_id, nilai status aktif, seluruh jabatan,
   boleh_menyetujui, referensi tahap, query SELECT dan hasilnya. Jangan kirim
   nomor penuh, token, password, atau isi .env.
   Bedakan ORIGINAL_EVENT_UNAVAILABLE, ACTOR_CONTEXT_MISSING, SENDER_UNRESOLVED,
   ACCOUNT_NOT_FOUND, MULTIPLE_MATCHES, ACCOUNT_INACTIVE, ROLE_NOT_ALLOWED,
   DB_LOOKUP_FAILED, RECORD_SCOPE_MISMATCH, dan VERIFIED.

Setelah perbaikan terpasang dan diagnosis VERIFIED, minta Admin mengirim ulang
@Hermes KM SETUJUI kode=KM-20261118-4571BD dari grup pencatatan.
Gunakan identitas tepercaya pesan ulang itu untuk verifikasi dan persetujuan
dalam transaksi. Cek status tahap terkini: jika sudah disetujui, jangan menimpa
pelaku/waktu persetujuan atau mengirim laporan kedua. Jangan otomatis memutar
ulang persetujuan dari teks diagnosis atau sesi CLI.

Jika persetujuan baru berhasil COMMIT, pengukuran dikunci dan laporan memakai
antrean/deduplikasi ke 120363431240237632@g.us sesuai panduan laporan.
```

`@Hermes` pada contoh berarti mention nomor bot yang sebenarnya. Diagnosis lama
tetap dapat dilakukan dari kanal pengelola, tetapi pesan diagnosis itu tidak
menggantikan identitas pengirim WhatsApp pada persetujuan.

## Pemeriksaan adapter pada mesin Hermes

Periksa versi dan kode instalasi yang benar-benar menjalankan gateway. Pada
source resmi Hermes saat panduan dibuat, `SessionSource` mempunyai `user_id`
dan `user_id_alt`, sedangkan konteks giliran juga menyimpan pelaku event.
Reader `gateway.session_context.get_session_env` membaca konteks per giliran.
`HERMES_SESSION_ACTOR_ID` membedakan pelaku giliran dari rute sesi;
`HERMES_SESSION_CHAT_ID` dan `HERMES_SESSION_MESSAGE_ID` membantu mengikatnya
ke pesan yang sedang diproses. Nama/fitur ini perlu dicocokkan dengan versi
terpasang. Jangan menganggap import modul pada proses Python baru otomatis
memiliki konteks proses gateway yang sedang berjalan.

Helper sebaiknya menerima konteks dari adapter secara langsung. Proses anak
hanya boleh memakai metadata yang benar-benar diteruskan runtime ke proses
itu dan terikat pada event yang sama. Nilai buatan dari caption, argumen
`sender_phone` oleh model, file lingkungan statis, atau sesi orang lain bukan
bukti identitas. Jika identitas pelaku sengaja dikosongkan setelah beberapa
pengirim digabung dalam satu giliran, minta satu pesan persetujuan baru yang
dapat diikat ke satu pelaku; jangan mengisi ulang dari rute sesi lama.

Source prompt Hermes dapat hanya menampilkan nama pengirim atau menyamarkan
ID. Pemeriksaan identitas karena itu dilakukan oleh adapter/tool/backend,
bukan bergantung pada ada/tidaknya nomor mentah pada prompt model.
Jangan menonaktifkan privasi, mengubah kebijakan grup, mematikan mention,
atau membuka akses semua nomor untuk mengatasi kehilangan konteks ini.

Perubahan pada repositori ini adalah panduan diagnosis. Tidak ada perubahan
akun, persetujuan, konfigurasi gateway, atau deployment server Hermes yang
dilakukan oleh dokumen ini.

Referensi source resmi:

- [Sumber sesi dan perakitan prompt](https://github.com/NousResearch/hermes-agent/blob/main/gateway/session.py)
- [Konteks runtime per giliran](https://github.com/NousResearch/hermes-agent/blob/main/gateway/session_context.py)
- [Pemetaan identitas WhatsApp](https://github.com/NousResearch/hermes-agent/blob/main/gateway/whatsapp_identity.py)
