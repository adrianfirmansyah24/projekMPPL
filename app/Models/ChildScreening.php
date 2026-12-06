<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ChildScreening extends Model
{
    protected $hidden = ['submission_hash', 'import_fingerprint', 'foto_muka', 'foto_mata', 'foto_kuku'];

    protected $casts = ['report' => 'array', 'saved_at' => 'datetime'];

    protected $fillable = [
        'user_id',
        'import_fingerprint',
        'submission_id',
        'submission_hash',
        'report',
        'saved_at',
        'nama_anak',
        'usia_bulan',
        'jenis_kelamin',
        'berat_badan',
        'tinggi_badan',
        'status_stunting',
        'status_anemia',
        'level_urgensi',
        'catatan',
        'foto_muka',
        'foto_mata',
        'foto_kuku',
    ];
}
