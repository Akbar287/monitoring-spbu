<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Ramsey\Uuid\Uuid;

class DetailRencanaPembelian extends Model
{
    use HasFactory;

    protected $table = 'detail_rencana_pembelian';

    protected $primaryKey = 'detail_rencana_pembelian_id';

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
        'rencana_pembelian_id',
        'produk_id',
        'kitir_produk_id',
        'jumlah',
        'satuan_jumlah',
        'rit',
        'harga',
        'total_harga',
        'is_confirmation',
        'ms2',
        'delivery',
        'kode_detail',
        'is_lanjut_bayar',
    ];

    protected $attributes = ['is_lanjut_bayar' => true];

    protected $casts = ['is_lanjut_bayar' => 'boolean'];

    /** Produk yang masih dibeli; yang dibatalkan di tahap Pembayaran tidak ikut proses mana pun. */
    public function scopeLanjut($query)
    {
        return $query->where('is_lanjut_bayar', true);
    }

    public function labelProduk(): string
    {
        return ($this->produk?->nama_produk ?? '-').($this->is_lanjut_bayar ? '' : ' (dibatalkan)');
    }

    public function rencana_pembelian()
    {
        return $this->belongsTo(RencanaPembelian::class, 'rencana_pembelian_id', 'rencana_pembelian_id');
    }

    public function detail_rencana_pembelian_ms2()
    {
        return $this->hasMany(DetailRencanaPembelianMs2::class, 'detail_rencana_pembelian_id', 'detail_rencana_pembelian_id');
    }

    public function produk()
    {
        return $this->belongsTo(Produk::class, 'produk_id', 'produk_id');
    }

    public function kitir_produk()
    {
        return $this->belongsTo(KitirProduk::class, 'kitir_produk_id', 'kitir_produk_id');
    }

    public function file_lo()
    {
        return $this->belongsToMany(FileLo::class, 'detail_rencana_file', 'detail_rencana_pembelian_id', 'file_lo_id');
    }
}
