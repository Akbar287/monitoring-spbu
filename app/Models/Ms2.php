<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Ramsey\Uuid\Uuid;

class Ms2 extends Model
{
    use HasFactory;
    protected $table = 'ms2';
    protected $primaryKey = 'ms2_id';
    public $incrementing = false;
    protected $keyType = 'string';
    protected static function boot()
    {
        parent::boot();

        static::creating(function ($model) {
            $model->{$model->getKeyName()} = Uuid::uuid4()->toString();
        });
    }

    protected $fillable = [
        'member_id',
        'tanggal',
        'kode_sms',
        'is_done'
    ];

    public function member()
    {
        // Riwayat tetap menampilkan nama pegawai yang sudah dihapus.
        return $this->belongsTo(Member::class, 'member_id', 'member_id')->withTrashed();
    }

    public function detail_rencana_pembelian_ms2()
    {
        return $this->hasMany(DetailRencanaPembelianMs2::class, 'ms2_id', 'ms2_id');
    }

    public function rencana_pembelian()
    {
        return $this->belongsTo(RencanaPembelian::class, 'rencana_pembelian_id', 'rencana_pembelian_id');
    }

    public function pembayaran()
    {
        return $this->hasMany(Pembayaran::class, 'ms2_id', 'ms2_id');
    }

    public function pengiriman()
    {
        return $this->hasManyThrough(Pengiriman::class, Pembayaran::class, 'ms2_id', 'pembayaran_id', 'ms2_id', 'pembayaran_id');
    }
}
