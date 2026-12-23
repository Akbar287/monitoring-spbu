<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Jurnal extends Model
{
    use HasFactory, HasUuids;
    protected $table = 'jurnal';
    protected $primaryKey = 'jurnal_id';

    protected $fillable = [
        'spbu_id',
        'nomor_jurnal',
        'tanggal',
        'keterangan',
        'tipe_sumber',
        'sumber_id',
        'is_posted',
        'posted_by',
    ];

    public function spbu()
    {
        return $this->belongsTo(Spbu::class, 'spbu_id', 'spbu_id');
    }

    public function jurnal_detail()
    {
        return $this->hasMany(JurnalDetail::class, 'jurnal_id', 'jurnal_id')->orderBy('urutan');
    }

    public function member()
    {
        // Riwayat tetap menampilkan nama pegawai yang sudah dihapus.
        return $this->belongsTo(Member::class, 'posted_by', 'member_id')->withTrashed();
    }
}
