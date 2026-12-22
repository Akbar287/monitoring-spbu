<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;
use Ramsey\Uuid\Uuid;

class ValidasiPenerimaan extends Model
{
    use HasFactory;
    protected $table = 'validasi_penerimaan';
    protected $primaryKey = 'validasi_penerimaan_id';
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
        'validasi_penerimaan_components_id',
        'file_lo_id',
        'nama_file',
        'nama_dokumen',
        'catatan'
    ];

    public function path(): string
    {
        return 'validasi-penerimaan/'.$this->file_lo_id.'/'.basename($this->nama_file);
    }

    public function tersedia(): bool
    {
        return $this->nama_file !== '' && Storage::disk('local')->exists($this->path());
    }

    public function validasi_penerimaan_components () {
        return $this->belongsTo(ValidasiPenerimaanComponents::class, 'validasi_penerimaan_components_id', 'validasi_penerimaan_components_id');
    }
    
    public function file_lo () {
        return $this->belongsTo(FileLo::class, 'file_lo_id', 'file_lo_id');
    }
}
