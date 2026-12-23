<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use App\Exports\JadwalKerjaExport;
use App\Imports\JadwalKerjaImport;
use App\Models\JamKerja;
use App\Models\Member;
use App\Models\Nozzle;
use App\Models\Penjadwalan;
use App\Models\StatusKehadiran;
use App\Models\ValidateBarcode;
use App\Support\JadwalKerja;
use App\Support\JadwalKerjaExcel;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class JadwalKerjaController extends Controller
{
    public function __construct()
    {
        date_default_timezone_set('Asia/Jakarta');
    }
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $employee = Member::get();
        $jamKerja = JamKerja::orderBy('nama_jam_kerja', 'asc')->get();
        $nozzle = Nozzle::select('nozzle_id', 'nama_nozzle')->orderBy('nama_nozzle', 'asc')->get();
        return Inertia::render('JadwalKerja/Index', [
            'title' => 'Penjadwalan Pegawai',
            'breadcrumbs' => [['label' => 'Jadwal & Absensi', 'url' => route('menu.jadwal_absensi')]],
            'employees' => $employee->map(fn ($u) => [
                'id' => $u->member_id,
                'nama' => optional($u->ktp()->first())->nama,
                'jabatan' => $u->jabatan()->select('nama_jabatan')->pluck('nama_jabatan')->all(),
            ])->values()->all(),
            'jamKerjaOptions' => $jamKerja->map(fn ($s) => ['value' => $s->jam_kerja_id, 'label' => $s->nama_jam_kerja])->values()->all(),
            'nozzleOptions' => $nozzle->map(fn ($s) => ['value' => $s->nozzle_id, 'label' => $s->nama_nozzle])->values()->all(),
            'api' => [
                'cek' => route('jadwal_kerja.cek_api'),
                'store' => route('jadwal_kerja.jadwal_api'),
                'delete' => route('jadwal_kerja.destroy_api'),
            ],
            'links' => [
                'qr' => route('jadwal-kerja.qr'),
                'upload' => route('jadwal-kerja.upload_file'),
            ],
        ]);
    }

    /**
     * Unduh template Excel berisi daftar pegawai, jam kerja, dan nozzle terkini.
     */
    public function template()
    {
        $path = tempnam(sys_get_temp_dir(), 'jadwal');
        (new JadwalKerjaExport)->write($path);

        return response()->download($path, 'Template-Jadwal-Kerja.xlsx', [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ])->deleteFileAfterSend();
    }

    public function upload_file(Request $request)
    {
        $waktuMulai = $request->has('waktu_mulai') ? Carbon::createFromFormat('Y-m-d', $request->waktu_mulai) : Carbon::now()->firstOfMonth();
        $waktuSelesai = $request->has('waktu_selesai') ? Carbon::createFromFormat('Y-m-d', $request->waktu_selesai) : Carbon::now()->endOfMonth();
        if ($waktuMulai->gt($waktuSelesai)) {
            $temp = $waktuMulai;
            $waktuMulai = $waktuSelesai;
            $waktuSelesai = $temp;
        }
        $waktuMulai = $waktuMulai->format('Y-m-d');
        $waktuSelesai = $waktuSelesai->format('Y-m-d');
        $member = Member::select('member.member_id', 'ktp.nama')->join('ktp', 'ktp.ktp_id', 'member.ktp_id')->orderBy('ktp.nama', 'asc')->get();
        $jamKerja = JamKerja::select('jam_kerja_id', 'nama_jam_kerja')->orderBy('nama_jam_kerja', 'asc')->get();
        $memberSelected = 'all';
        $jamKerjaSelected = 'all';

        return Inertia::render('JadwalKerja/Upload', [
            'title' => 'Upload Jadwal Kerja',
            'breadcrumbs' => [
                ['label' => 'Jadwal & Absensi', 'url' => route('menu.jadwal_absensi')],
                ['label' => 'Penjadwalan', 'url' => route('jadwal-kerja.index')],
            ],
            'deleteAction' => route('jadwal-kerja.upload_file.delete'),
            'uploadAction' => route('jadwal-kerja.upload_file.store'),
            'templateUrl' => route('jadwal-kerja.upload_file.template'),
            'backUrl' => route('jadwal-kerja.index'),
            'maxKb' => JadwalKerjaExcel::maxKb(),
            'maxRows' => JadwalKerjaExcel::MAX_ROWS,
            'withoutRole' => JadwalKerjaExcel::withoutRole()->all(),
            'memberUrl' => route('member.index'),
            'filters' => [
                'waktu_mulai' => $waktuMulai,
                'waktu_selesai' => $waktuSelesai,
                'member' => $memberSelected,
                'jam_kerja' => $jamKerjaSelected,
            ],
            'members' => $member->map(fn ($item) => ['value' => $item->member_id, 'label' => $item->nama])->values()->all(),
            'jamKerja' => $jamKerja->map(fn ($item) => ['value' => $item->jam_kerja_id, 'label' => $item->nama_jam_kerja])->values()->all(),
        ]);
    }

    /**
     * Impor jadwal dari Excel. Bila ada baris yang salah, tidak ada jadwal yang disimpan.
     */
    public function upload_file_store(Request $request)
    {
        $request->validate([
            'file' => ['required', 'file', 'extensions:xlsx,xls', 'max:' . JadwalKerjaExcel::maxKb()],
        ], [
            'file.required' => 'Pilih file Excel terlebih dahulu.',
            'file.uploaded' => 'File gagal diunggah. Periksa ukuran file lalu coba lagi.',
            'file.extensions' => 'File harus berformat .xlsx atau .xls.',
            'file.max' => 'Ukuran file maksimal :max KB.',
        ]);

        $result = (new JadwalKerjaImport)->store($request->file('file'));
        $message = $this->savedMessage($result);

        return redirect()->route('jadwal-kerja.upload_file')->with('msg', '<div class="alert alert-success alert-dismissible fade show" role="alert"><strong>Sukses!</strong> ' . $message . '<button type="button" class="close" data-dismiss="alert" aria-label="Close"><span aria-hidden="true">&times;</span></button></div>');
    }

    /**
     * Display the specified resource.
     */
    public function qrcode(Request $request)
    {
        $member = Member::select('member.member_id', 'ktp.nama')->join('ktp', 'ktp.ktp_id', 'member.ktp_id')->orderBy('ktp.nama', 'asc')->get();
        $statusKehadiran = StatusKehadiran::orderBy('nama_kehadiran', 'asc')->get();
        $tanggal = request('tanggal') ?? Carbon::now()->format('Y-m-d');
        $memberSelected = request('member') ?? 'all';
        $statusKehadiranSelected = request('status_kehadiran_id') ?? 'all';
        $this->checkAndCreateQrCode($tanggal);

        $data = Penjadwalan::select('random_string_barcode.is_active', 'random_string_barcode.barcode', 'random_string_barcode.finish', 'penjadwalan.tanggal', 'jabatan.nama_jabatan', 'jam_kerja.nama_jam_kerja', 'ktp.nama')
            ->join('member', 'member.member_id', 'penjadwalan.member_id')
            ->join('ktp', 'member.ktp_id', 'ktp.ktp_id')
            ->join('random_string_barcode', 'random_string_barcode.penjadwalan_id', 'penjadwalan.penjadwalan_id')
            ->join('jam_kerja', 'penjadwalan.jam_kerja_id', 'jam_kerja.jam_kerja_id')
            ->join('jabatan', 'jabatan.jabatan_id', 'penjadwalan.jabatan_id')
            ->where('random_string_barcode.is_active', true)
            ->where('penjadwalan.tanggal', $tanggal)
            ->when($memberSelected !== 'all', fn ($query) => $query->where('penjadwalan.member_id', $memberSelected))
            ->when($statusKehadiranSelected !== 'all', fn ($query) => $query->where('penjadwalan.status_kehadiran_id', $statusKehadiranSelected))
            ->orderBy('jam_kerja.urutan')->orderBy('ktp.nama')
            ->get();

        return Inertia::render('JadwalKerja/Qr', [
            'title' => 'QR Code',
            'breadcrumbs' => [
                ['label' => 'Jadwal & Absensi', 'url' => route('menu.jadwal_absensi')],
                ['label' => 'Penjadwalan', 'url' => route('jadwal-kerja.index')],
            ],
            'backUrl' => route('jadwal-kerja.index'),
            'filters' => [
                'tanggal' => $tanggal,
                'member' => $memberSelected,
                'status_kehadiran_id' => $statusKehadiranSelected,
            ],
            'members' => $member->map(fn ($item) => ['value' => $item->member_id, 'label' => $item->nama])->values()->all(),
            'statuses' => $statusKehadiran->map(fn ($item) => ['value' => $item->status_kehadiran_id, 'label' => $item->nama_kehadiran])->values()->all(),
            'items' => $data->map(fn ($item) => [
                'barcode' => $item->barcode,
                'nama' => $item->nama,
                'qr' => (string) \QrCode::size(150)->generate($item->barcode),
                'tanggalJam' => Carbon::createFromFormat('Y-m-d', $item->tanggal)->format('d F Y') . ' (' . $item->nama_jam_kerja . ')',
                'jabatan' => $item->nama_jabatan,
                'finish' => Carbon::createFromFormat('Y-m-d H:i:s', $item->finish)->diffForHumans(),
            ])->values()->all(),
        ]);
    }

    /** Pastikan setiap jadwal pada tanggal ini punya QR yang masih berlaku. */
    private function checkAndCreateQrCode(string $tanggal): void
    {
        $setting = ValidateBarcode::aktif();
        $schedules = Penjadwalan::where('tanggal', $tanggal)
            ->whereHas('status_kehadiran', fn ($status) => $status->where('nama_kehadiran', 'Dijadwalkan'))
            ->whereDoesntHave('random_string_barcode', fn ($code) => $code->where('is_active', true)->where('finish', '>', Carbon::now()))
            ->pluck('penjadwalan_id');

        DB::transaction(function () use ($schedules, $setting) {
            DB::table('random_string_barcode')->whereIn('penjadwalan_id', $schedules)->where('is_active', true)->update(['is_active' => false]);
            DB::table('random_string_barcode')->insert($schedules->map(fn ($id) => JadwalKerja::barcode($id, $setting))->all());
        });
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function delete(Request $request)
    {
        $request->validate([
            'waktu_mulai' => ['required'],
            'waktu_selesai' => ['required'],
            'jam_kerja' => ['required'],
            'member' => ['required'],
        ]);

        $waktuMulai = $request->has('waktu_mulai') ? Carbon::createFromFormat('Y-m-d', $request->waktu_mulai) : Carbon::now()->firstOfMonth();
        $waktuSelesai = $request->has('waktu_selesai') ? Carbon::createFromFormat('Y-m-d', $request->waktu_selesai) : Carbon::now()->endOfMonth();
        if ($waktuMulai->gt($waktuSelesai)) {
            $temp = $waktuMulai;
            $waktuMulai = $waktuSelesai;
            $waktuSelesai = $temp;
        }
        $waktuMulai = $waktuMulai->format('Y-m-d');
        $waktuSelesai = $waktuSelesai->format('Y-m-d');

        if ($request->jam_kerja == 'all') {
            if ($request->member == 'all') {
                Penjadwalan::whereBetween('tanggal', [$waktuMulai, $waktuSelesai])->delete();
            } else {
                $member = Member::where('member_id', $request->member)->first();
                if (!is_null($member)) {
                    $member->penjadwalan()->whereBetween('tanggal', [$waktuMulai, $waktuSelesai])->delete();
                }
            }
        } else {
            if ($request->member == 'all') {
                $jamKerja = JamKerja::where('jam_kerja_id', $request->jam_kerja)->first();
                if (!is_null($jamKerja)) {
                    $jamKerja->penjadwalan()->whereBetween('tanggal', [$waktuMulai, $waktuSelesai])->delete();
                }
            } else {
                $member = Member::where('member_id', $request->member)->first();
                $jamKerja = JamKerja::where('jam_kerja_id', $request->jam_kerja)->first();

                $jamKerja->penjadwalan()->where('member_id', $member->member_id)->whereBetween('tanggal', [$waktuMulai, $waktuSelesai])->delete();
            }
        }

        return redirect('/jadwal_absensi/jadwal/upload/')->with('msg', '<div class="alert alert-success alert-dismissible fade show" role="alert"><strong>Sukses!</strong> Jadwal Kerja Sudah Di hapus. <button type="button" class="close" data-dismiss="alert" aria-label="Close"><span aria-hidden="true">&times;</span></button></div>');
    }

    /**
     * Update the specified resource in storage.
     */
    public function destroy(Request $request)
    {
        $request->validate([
            'member_id' => ['required'],
            'penjadwalan_id' => ['required'],
        ]);

        Penjadwalan::where('member_id', $request->member_id)->where('penjadwalan_id', $request->penjadwalan_id)->delete();

        return response()->json([
            'status' => true,
            'message' => 'Jadwal telah dihapus.',
            'schedule' => $this->getSchedule(request('member_id'))
        ], 200);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function cek(Request $request)
    {
        $request->validate([
            'member_id' => ['required']
        ]);

        return response()->json([
            'status' => true,
            'message' => 'Employee has been scheduled',
            'schedule' => $this->getSchedule(request('member_id'))
        ], 200);
    }

    public function jadwal(Request $request)
    {
        $nozzles = Nozzle::pluck('nozzle_id')->all();
        $data = $request->validate([
            'member_id' => ['required', 'string'],
            'jabatan' => ['required', 'string'],
            'tanggal' => ['required', 'array'],
            'tanggal.*' => ['required', 'date_format:Y-m-d'],
            'jam_kerja' => ['required', 'array', 'size:' . count((array) $request->tanggal)],
            'jam_kerja.*' => ['required', Rule::in(JamKerja::pluck('jam_kerja_id')->all())],
            'nozzle' => ['required', 'array', 'size:' . count((array) $request->tanggal)],
            'nozzle.*' => ['required', Rule::in(['all', ...$nozzles])],
        ], [
            'tanggal.*' => 'Tanggal wajib diisi dengan benar.',
            'jam_kerja.*' => 'Jam kerja wajib dipilih dari daftar.',
            'nozzle.*' => 'Nozzle wajib dipilih dari daftar.',
        ]);

        $jabatan = Member::find($data['member_id'])?->jabatan()->where('nama_jabatan', $data['jabatan'])->first();
        if (! $jabatan) {
            throw ValidationException::withMessages(['jabatan' => 'Pegawai tidak memiliki jabatan ini.']);
        }

        [$jamKerja, $nozzle] = [array_values($data['jam_kerja']), array_values($data['nozzle'])];
        $rows = [];
        foreach (array_values($data['tanggal']) as $i => $tanggal) {
            $rows[] = [
                'member_id' => $data['member_id'],
                'jabatan_id' => $jabatan->jabatan_id,
                'jam_kerja_id' => $jamKerja[$i],
                'tanggal' => $tanggal,
                'nozzle' => $nozzle[$i] === 'all' ? $nozzles : [$nozzle[$i]],
            ];
        }
        $result = JadwalKerja::save($rows);

        return response()->json([
            'status' => 'success',
            'message' => $this->savedMessage($result),
            'created' => $result['created'],
            'schedule' => $this->getSchedule($data['member_id'])
        ], 201);
    }

    private function savedMessage(array $result): string
    {
        return $result['created'] . ' jadwal baru disimpan.'
            . ($result['skipped'] ? ' ' . $result['skipped'] . ' jadwal dilewati karena sudah ada.' : '');
    }

    private function getSchedule($memberId): array
    {
        return Penjadwalan::with('jam_kerja')->where('member_id', $memberId)->orderBy('tanggal')->get()
            ->sortBy(fn ($schedule) => [$schedule->tanggal, $schedule->jam_kerja->urutan])
            ->map(fn ($schedule) => [
                'id' => $schedule->penjadwalan_id,
                'title' => $schedule->jam_kerja->nama_jam_kerja,
                'start' => $schedule->tanggal . 'T' . $schedule->jam_kerja->jam_datang_in,
                'end' => $schedule->tanggal . 'T' . $schedule->jam_kerja->jam_pulang_out,
            ])->values()->all();
    }

    function transpose($array_one)
    {
        $array_two = [];
        foreach ($array_one as $key => $item) {
            foreach ($item as $subkey => $subitem) {
                $array_two[$subkey][$key] = $subitem;
            }
        }
        return $array_two;
    }
}
