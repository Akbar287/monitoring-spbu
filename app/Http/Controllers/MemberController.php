<?php

namespace App\Http\Controllers;

use App\Exports\MemberExport;
use App\Http\Requests\MemberRequest;
use App\Imports\MemberImport;
use App\Models\Jabatan;
use App\Models\Ktp;
use App\Models\Member;
use App\Models\StatusMember;
use App\Support\MenuAccess;
use App\Support\Peran;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;
use Yajra\DataTables\DataTables;
use Illuminate\Support\Facades\Route;

class MemberController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if ($request->ajax() && ! $request->inertia()) {
            $data = Member::select('member.member_id')->addSelect('member.avatar')->addSelect('ktp.nama')->addSelect('ktp.verified')->addSelect('userlogin.username')->join('ktp', 'ktp.ktp_id', 'member.ktp_id')->join('userlogin', 'userlogin.member_id', 'member.member_id');
            return DataTables::of($data)
                ->addIndexColumn()
                ->addColumn('avatar', function ($row) {
                    $actionBtn = '<img class="img img-thumbnail" style="width: 80;height: 80px;" src="' . asset('/storage/profile_img/' . ($row->avatar != null || $row->avatar != '' ? $row->avatar : 'default.png')) . '" />';
                    return $actionBtn;
                })
                ->addColumn('verified', function ($row) {
                    $actionBtn = $row->verified == 1 ? 'Terverifikasi' : 'Tidak Verifikasi';
                    return $actionBtn;
                })
                ->addColumn('action', function ($row) {
                    $actionBtn = '<a href="' . route('member.show', $row->member_id) . '" class="edit btn btn-success btn-sm">Detail</a>';
                    return $actionBtn;
                })
                ->rawColumns(['action', 'avatar'])
                ->make(true);
        }
        return Inertia::render('Table/Index', [
            'title' => 'Pegawai',
            'cardTitle' => 'List Pegawai',
            'breadcrumbs' => [['label' => 'Master Data', 'url' => route('menu.master')]],
            'createUrl' => route('member.create'),
            'headerActions' => self::bolehEkspor() ? [['label' => 'Unduh Excel', 'url' => route('member.export'), 'color' => 'light', 'icon' => 'file-download']] : [],
            'memberImport' => [
                'url' => route('member.import.store'),
                'template' => route('member.import.template'),
                'maxRows' => MemberImport::MAX_ROWS,
                'maxKb' => MemberImport::maxKb(),
            ],
            'table' => [
                'url' => $request->url(),
                'columns' => [
                    ['label' => 'Gambar', 'data' => 'avatar', 'orderable' => false, 'searchable' => false, 'raw' => true],
                    ['label' => 'Nama', 'data' => 'nama'],
                    ['label' => 'Username', 'data' => 'username'],
                    ['label' => 'Verifikasi', 'data' => 'verified'],
                    ['label' => 'Aksi', 'data' => 'action', 'orderable' => false, 'searchable' => false, 'raw' => true],
                ],
            ],
        ]);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        return $this->form(null);
    }

    public function export()
    {
        abort_unless(self::bolehEkspor(), 403);

        return Excel::download(new MemberExport, 'Data-Pegawai-'.now()->format('Y-m-d').'.xlsx');
    }

    /** Berisi NIK dan kontak semua pegawai. Sebelum matriks izin aktif, hanya untuk manajemen. */
    private static function bolehEkspor(): bool
    {
        return app(MenuAccess::class)->active() || Peran::manajemen();
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(MemberRequest $memberRequest)
    {
        $member = DB::transaction(function () {
            $member = Ktp::firstOrCreate($this->ktpData())->member()->create($this->memberData() + ['avatar' => 'default.png']);
            $member->user_login()->create($this->userloginData());

            return $member;
        });

        return $this->tersimpan($member, 'ditambah');
    }

    /**
     * Display the specified resource.
     */
    public function show(Member $member)
    {
        $ktp = $member->ktp()->first();
        $login = $member->user_login()->first();

        return Inertia::render('Show/Index', [
            'title' => 'Detail Pegawai',
            'breadcrumbs' => [['label' => 'Master Data', 'url' => route('menu.master')], ['label' => 'Pegawai', 'url' => route('member.index')]],
            'backUrl' => route('member.index'),
            'fields' => [
                ['label' => 'NIK', 'value' => optional($ktp)->nik],
                ['label' => 'Nama', 'value' => optional($ktp)->nama],
                ['label' => 'Tempat, Tanggal lahir', 'value' => optional($ktp)->tempat_lahir . ', ' . optional($ktp)->tanggal_lahir],
                ['label' => 'Jenis Kelamin', 'value' => ucfirst(optional($ktp)->jenis_kelamin ?? '')],
                ['label' => 'Email', 'value' => $member->email],
                ['label' => 'Nomor HP', 'value' => $member->no_hp],
                ['label' => 'Nomor Whatsapp', 'value' => $member->no_wa],
                ['label' => 'Nama Kontak Darurat', 'value' => $member->nama_emergency],
                ['label' => 'Nomor HP Darurat', 'value' => $member->no_hp_emergency],
                ['label' => 'Nomor Whatsapp Darurat', 'value' => $member->no_wa_emergency],
                ['label' => 'Bergabung Sejak', 'value' => $member->bergabung_sejak],
                ['label' => 'Status Member', 'value' => optional($member->status_member()->first())->nama_status],
                ['label' => 'Username', 'value' => optional($login)->username],
                ['label' => 'Verifikasi', 'value' => filter_var(optional($ktp)->verified, FILTER_VALIDATE_BOOLEAN) ? 'Terverifikasi' : 'Tidak Terverifikasi'],
                ['label' => 'Aktif', 'value' => filter_var(optional($login)->is_aktif, FILTER_VALIDATE_BOOLEAN) ? 'Aktif' : 'Tidak Aktif'],
            ],
            'image' => $member->avatar ? asset('storage/profile_img/' . $member->avatar) : null,
            'actions' => [
                ['label' => 'Ubah', 'url' => route('member.edit', $member->member_id), 'color' => 'primary', 'icon' => 'pen'],
                ['label' => 'Jabatan', 'url' => route('member.jabatan.index', $member->member_id), 'color' => 'info', 'icon' => 'sitemap'],
                ['label' => 'Reset Password', 'method' => 'put', 'url' => route('member.reset_pw', $member->member_id), 'color' => 'warning', 'icon' => 'key', 'confirm' => 'Password member ini akan direset. Lanjutkan?'],
            ],
            'deleteUrl' => route('member.destroy', $member->member_id),
        ]);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(Member $member)
    {
        return $this->form($member);
    }

    /** Satu halaman untuk tambah dan ubah. */
    private function form(?Member $member)
    {
        $ktp = $member?->ktp;
        $login = $member?->user_login;

        return Inertia::render('Pegawai/Form', [
            'title' => $member ? 'Ubah Pegawai' : 'Tambah Pegawai',
            'breadcrumbs' => [['label' => 'Master Data', 'url' => route('menu.master')], ['label' => 'Pegawai', 'url' => route('member.index')]],
            'backUrl' => $member ? route('member.show', $member) : route('member.index'),
            'method' => $member ? 'put' : 'post',
            'action' => $member ? route('member.update', $member) : route('member.store'),
            'avatar' => $member?->avatar && $member->avatar !== 'default.png' ? asset('storage/profile_img/'.$member->avatar) : null,
            'statuses' => StatusMember::orderBy('nama_status')->get()
                ->map(fn ($s) => ['value' => $s->status_member_id, 'label' => $s->nama_status, 'hint' => $s->keterangan]),
            'values' => [
                'nik' => $ktp?->nik,
                'nama' => $ktp?->nama,
                'tempat_lahir' => $ktp?->tempat_lahir,
                'tanggal_lahir' => $ktp?->tanggal_lahir,
                'jenis_kelamin' => $ktp?->jenis_kelamin,
                'verified' => filter_var($ktp?->verified, FILTER_VALIDATE_BOOLEAN),
                'email' => $member?->email,
                'no_hp' => $member?->no_hp,
                'no_wa' => $member?->no_wa,
                'nama_emergency' => $member?->nama_emergency,
                'no_hp_emergency' => $member?->no_hp_emergency,
                'no_wa_emergency' => $member?->no_wa_emergency,
                'bergabung_sejak' => $member ? $member->bergabung_sejak : now()->format('Y-m-d'),
                'status_member_id' => $member?->status_member_id,
                'username' => $login?->username,
                'password' => '',
                'is_aktif' => $member ? filter_var($login?->is_aktif, FILTER_VALIDATE_BOOLEAN) : true,
            ],
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(MemberRequest $memberRequest, Member $member)
    {
        DB::transaction(function () use ($memberRequest, $member) {
            $member->update($this->memberData());
            $member->ktp()->update($this->ktpData());
            $akun = $this->userloginData();
            if (! $memberRequest->filled('password')) {
                unset($akun['password']);
            }
            $member->user_login()->updateOrCreate([], $akun);
        });

        return $this->tersimpan($member, 'diubah');
    }

    private function tersimpan(Member $member, string $aksi)
    {
        return redirect('/master/member/'.$member->member_id)->with('msg', '<div class="alert alert-success alert-dismissible fade show" role="alert"><strong>Sukses!</strong> Data Pegawai sudah '.$aksi.'.<button type="button" class="close" data-dismiss="alert" aria-label="Close"><span aria-hidden="true">&times;</span></button></div>');
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Member $member)
    {
        $member->user_login()->delete();
        $member->ktp()->delete();
        $member->delete();

        return redirect('/master/member')->with('msg', '<div class="alert alert-success alert-dismissible fade show" role="alert"><strong>Sukses!</strong> Data Member sudah dihapus.<button type="button" class="close" data-dismiss="alert" aria-label="Close"><span aria-hidden="true">&times;</span></button></div>');
    }

    public function ktpData()
    {
        return [
            'nik' => request('nik'),
            'nama' => request('nama'),
            'tempat_lahir' => request('tempat_lahir'),
            'tanggal_lahir' => request('tanggal_lahir'),
            'jenis_kelamin' => request('jenis_kelamin'),
            'verified' => request()->boolean('verified'),
        ];
    }
    public function memberData()
    {
        return [
            'status_member_id' => request('status_member_id'),
            'email' => request('email'),
            'no_hp' => request('no_hp'),
            'no_wa' => request('no_wa'),
            'nama_emergency' => request('nama_emergency'),
            'no_hp_emergency' => request('no_hp_emergency'),
            'no_wa_emergency' => request('no_wa_emergency'),
            'bergabung_sejak' => request('bergabung_sejak')
        ];
    }
    public function userloginData()
    {
        return [
            'username' => request('username'),
            'password' => request('password'), // di-hash oleh cast UserLogin
            'is_aktif' => request()->boolean('is_aktif'),
        ];
    }

    /**
     * Display a listing of the resource.
     */
    public function member_jabatan_index(Request $request, Member $member)
    {
        if ($request->ajax() && ! $request->inertia()) {
            $data = Member::select('member.member_id')->addSelect('jabatan_member.jabatan_id')->addSelect('jabatan.nama_jabatan')->join('jabatan_member', 'jabatan_member.member_id', 'member.member_id')->join('jabatan', 'jabatan.jabatan_id', 'jabatan_member.jabatan_id')->where('member.member_id', $member->member_id)->get();
            return DataTables::of($data)
                ->addIndexColumn()
                ->addColumn('nama_divisi', function ($row) {
                    return Jabatan::find($row->jabatan_id)->level()->first()->divisi()->first()->nama_divisi;
                })
                ->addColumn('nama_level', function ($row) {
                    return Jabatan::find($row->jabatan_id)->level()->first()->nama_level;
                })
                ->addColumn('action', function ($row) {
                    $actionBtn = '<form action="' . route('member.jabatan.delete', [$row->member_id, $row->jabatan_id]) . '" method="POST"><input type="hidden" name="_method" value="delete">' . csrf_field() . '<button class="edit btn btn-danger btn-sm">Hapus</button></form>';
                    return $actionBtn;
                })
                ->rawColumns(['action'])
                ->make(true);
        }
        return Inertia::render('Table/Index', [
            'title' => 'Jabatan Pegawai',
            'breadcrumbs' => [['label' => 'Master Data', 'url' => route('menu.master')], ['label' => 'Pegawai', 'url' => route('member.index')], ['label' => 'Detail', 'url' => route('member.show', $member)]],
            'createUrl' => route('member.jabatan.create', $member),
            'table' => [
                'url' => $request->url(),
                'columns' => [
                    ['label' => 'Id Jabatan', 'data' => 'jabatan_id'],
                    ['label' => 'Nama Divisi', 'data' => 'nama_divisi'],
                    ['label' => 'Nama Level', 'data' => 'nama_level'],
                    ['label' => 'Nama Jabatan', 'data' => 'nama_jabatan'],
                    ['label' => 'Aksi', 'data' => 'action', 'orderable' => false, 'searchable' => false, 'raw' => true],
                ],
            ],
        ]);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function member_jabatan_create(Request $request, Member $member)
    {
        if ($request->ajax() && ! $request->inertia()) {
            $data = Jabatan::get();
            return DataTables::of($data)
                ->addIndexColumn()
                ->addColumn('nama_divisi', function ($row) {
                    if (is_null($row->level()->first())) {
                        return 'No Level';
                    } else {
                        if (is_null($row->level()->first()->divisi()->first())) {
                            return 'No Level';
                        } else {
                            return $row->level()->first()->divisi()->first()->nama_divisi ?? 'Tidak ada Data';
                        }
                    }
                })
                ->addColumn('nama_level', function ($row) {
                    return $row->level()->first()->nama_level ?? '-';
                })
                ->addColumn('action', function ($row) {
                    $actionBtn = $row->member()->where('member.member_id', Route::getCurrentRoute()->originalParameters()['member'])->count() > 0 ? 'Sudah'  : '<form action="' . url('/master/member/' . Route::getCurrentRoute()->originalParameters()['member'] . '/jabatan/' . $row->jabatan_id) . '" method="POST">' . csrf_field() . '<button class="edit btn btn-success btn-sm" title="Pilih" type="submit">Pilih</button></form>';
                    return $actionBtn;
                })
                ->rawColumns(['action'])
                ->make(true);
        }
        return Inertia::render('Table/Index', [
            'title' => 'Tambah Jabatan Pegawai',
            'breadcrumbs' => [['label' => 'Master Data', 'url' => route('menu.master')], ['label' => 'Pegawai', 'url' => route('member.index')], ['label' => 'Detail', 'url' => route('member.show', $member)]],
            'headerActions' => [['label' => 'Kembali', 'url' => route('member.jabatan.index', $member), 'color' => 'light', 'icon' => 'arrow-left']],
            'table' => [
                'url' => $request->url(),
                'columns' => [
                    ['label' => 'Nama Divisi', 'data' => 'nama_divisi'],
                    ['label' => 'Nama Level', 'data' => 'nama_level'],
                    ['label' => 'Nama Jabatan', 'data' => 'nama_jabatan'],
                    ['label' => 'Aksi', 'data' => 'action', 'orderable' => false, 'searchable' => false, 'raw' => true],
                ],
            ],
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function member_jabatan_store(Member $member, Jabatan $jabatan)
    {
        $cek = DB::table('jabatan_member')->where('member_id', $member->member_id)->where('jabatan_id', $jabatan->jabatan_id)->first();

        if (is_null($cek)) {
            DB::table('jabatan_member')->insert([
                'member_id' => $member->member_id,
                'jabatan_id' => $jabatan->jabatan_id,
            ]);
            return redirect('/master/member/' . $member->member_id . '/jabatan')->with('msg', '<div class="alert alert-success alert-dismissible fade show" role="alert"><strong>Sukses!</strong> Data Relasi Jabatan Member sudah ditambahkan.<button type="button" class="close" data-dismiss="alert" aria-label="Close"><span aria-hidden="true">&times;</span></button></div>');
        }
        return redirect('/master/member/' . $member->member_id . '/jabatan')->with('msg', '<div class="alert alert-success alert-dismissible fade show" role="alert"><strong>Sukses!</strong> Data Relasi Jabatan Member sudah ditambahkan.<button type="button" class="close" data-dismiss="alert" aria-label="Close"><span aria-hidden="true">&times;</span></button></div>');
    }

    public function reset_pw(Member $member)
    {
        $member->user_login()->first()->update([
            'password' => Hash::make('12345678')
        ]);

        return redirect('/master/member/' . $member->member_id)->with('msg', '<div class="alert alert-success alert-dismissible fade show" role="alert"><strong>Sukses!</strong> Password Pegawai sudah di reset.<button type="button" class="close" data-dismiss="alert" aria-label="Close"><span aria-hidden="true">&times;</span></button></div>');
    }

    public function member_jabatan_destroy(Member $member, Jabatan $jabatan)
    {
        DB::table('jabatan_member')->where('member_id', $member->member_id)->where('jabatan_id', $jabatan->jabatan_id)->delete();

        return redirect('/master/member/' . $member->member_id . '/jabatan')->with('msg', '<div class="alert alert-success alert-dismissible fade show" role="alert"><strong>Sukses!</strong> Data Relasi Jabatan Member sudah dihapus.<button type="button" class="close" data-dismiss="alert" aria-label="Close"><span aria-hidden="true">&times;</span></button></div>');
    }
}
