<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Kitir extends Model
{
    use HasFactory;

    protected $table = 'kitir';

    protected $primaryKey = 'kitir_id';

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
        'member_id',
        'total',
        'tanggal',
        'keterangan',
    ];

    public function kitir_produk()
    {
        return $this->hasMany(KitirProduk::class, 'kitir_id', 'kitir_id');
    }
}
