<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class KitirProduk extends Model
{
    use HasFactory;

    protected $table = 'kitir_produk';

    protected $primaryKey = 'kitir_produk_id';

    public $incrementing = false;

    protected $keyType = 'string';

    protected static function boot()
    {
        parent::boot();

        static::creating(function ($model) {
            $model->{$model->getKeyName()} = Uuid::uuid4()->toString();
        });
    }

    public $timestamps = false;

    protected $fillable = [
        'kitir_id',
        'produk_id',
        'stok_lo',
        'stok_rencana',
        'stok_sisa',
        'keterangan',
    ];

    public function kitir()
    {
        return $this->belongsTo(Kitir::class, 'kitir_id', 'kitir_id');
    }

    public function detail_rencana_pembelian()
    {
        return $this->hasOne(DetailRencanaPembelian::class, 'kitir_produk_id', 'kitir_produk_id');
    }
}
