<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Ramsey\Uuid\Uuid;

class FileLo extends Model
{
    use HasFactory;
    protected $table = 'file_lo';
    protected $primaryKey = 'file_lo_id';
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
        'pengiriman_id',
        'produk_id',
        'jumlah',
        'satuan_jumlah',
        'no_faktur',
        'no_lo',
        'nama_dokumen',
        'nama_file',
        'tanggal_upload',
    ];

    public function file_lampiran_lo()
    {
        return $this->hasMany(FileLampiranLo::class, 'file_lo_id', 'file_lo_id');
    }

    public function scopeMenungguPenerimaan(Builder $query): Builder
    {
        return $query->where('no_lo', '<>', '')->where('nama_file', '<>', '')->whereHas('pengiriman', fn ($q) => $q->where('is_confirmation_top', true)
            ->where('is_confirmation_admin', true)->where('is_done', true))
            ->whereDoesntHave('penerimaan');
    }

    public function scopeSiapDiterima(Builder $query): Builder
    {
        // Setiap komponen wajib harus memiliki foto untuk LO yang sama.
        return $query->menungguPenerimaan()->whereNotExists(
            ValidasiPenerimaanComponents::wajibAktif()
                ->whereDoesntHave('validasi_penerimaan', fn ($q) => $q
                    ->whereColumn('validasi_penerimaan.file_lo_id', 'file_lo.file_lo_id')
                    ->where('nama_file', '<>', ''))
        );
    }

    public function fotoWajibLengkap(): bool
    {
        $wajib = ValidasiPenerimaanComponents::wajibAktif()
            ->pluck('validasi_penerimaan_components_id');
        $tersedia = $this->validasi_penerimaan
            ->filter(fn ($foto) => $foto->tersedia())->pluck('validasi_penerimaan_components_id');

        return $wajib->diff($tersedia)->isEmpty();
    }

    public function validasi_penerimaan()
    {
        return $this->hasMany(ValidasiPenerimaan::class, 'file_lo_id', 'file_lo_id');
    }
    public function pengiriman()
    {
        return $this->belongsTo(Pengiriman::class, 'pengiriman_id', 'pengiriman_id');
    }
    public function produk()
    {
        return $this->belongsTo(Produk::class, 'produk_id', 'produk_id');
    }
    public function segel()
    {
        return $this->hasMany(Segel::class, 'file_lo_id', 'file_lo_id');
    }
    public function penerimaan()
    {
        return $this->hasOne(Penerimaan::class, 'file_lo_id', 'file_lo_id');
    }
    public function detail_rencana_pembelian()
    {
        return $this->belongsToMany(DetailRencanaPembelian::class, 'detail_rencana_file', 'file_lo_id', 'detail_rencana_pembelian_id');
    }
}
