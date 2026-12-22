<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Ramsey\Uuid\Uuid;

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
    protected $casts = ['aktif' => 'boolean', 'wajib' => 'boolean'];

    protected $fillable = [
        'nama_validasi',
        'catatan',
        'urutan',
        'wajib',
        'aktif'
    ];

    public function scopeWajibAktif(Builder $query): Builder
    {
        return $query->where('aktif', true)->where('wajib', true);
    }

    public function validasi_penerimaan () {
        return $this->hasMany(ValidasiPenerimaan::class, 'validasi_penerimaan_components_id', 'validasi_penerimaan_components_id');
    }
}
