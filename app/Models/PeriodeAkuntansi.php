<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PeriodeAkuntansi extends Model
{
    use HasFactory, HasUuids;
    protected $table = 'periode_akuntansi';
    protected $primaryKey = 'periode_akuntansi_id';

    protected $fillable = [
        'spbu_id',
        'tahun',
        'bulan',
        'is_closed',
        'closed_at',
        'closed_by',
    ];

    public function spbu()
    {
        return $this->belongsTo(Spbu::class, 'spbu_id', 'spbu_id');
    }
}
