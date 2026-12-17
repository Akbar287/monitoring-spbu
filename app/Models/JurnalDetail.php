<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class JurnalDetail extends Model
{
    use HasFactory, HasUuids;
    protected $table = 'jurnal_detail';
    protected $primaryKey = 'jurnal_detail_id';

    protected $fillable = [
        'jurnal_id',
        'coa_id',
        'urutan',
        'debit',
        'kredit',
        'keterangan',
    ];

    public function jurnal()
    {
        return $this->belongsTo(Jurnal::class, 'jurnal_id', 'jurnal_id');
    }

    public function coa()
    {
        return $this->belongsTo(Coa::class, 'coa_id', 'coa_id');
    }
}
