<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ValidasiPenerimaanComponents extends Model
{
    use HasFactory;
    protected $table = 'validasi_penerimaan_components';
    protected $primaryKey = 'validasi_penerimaan_components_id';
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
        'nama_validasi',
        'catatan',
        'urutan',
        'wajib',
        'aktif'
    ];

    public function validasi_penerimaan () {
        return $this->hasMany(ValidasiPenerimaan::class, 'validasi_penerimaan_components_id', 'validasi_penerimaan_components_id');
    }
}
