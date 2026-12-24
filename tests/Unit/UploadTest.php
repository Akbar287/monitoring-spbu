<?php

namespace Tests\Unit;

use App\Support\Upload;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Validator;
use Tests\TestCase;

class UploadTest extends TestCase
{
    public function test_batas_unggah_lima_mb_dan_tidak_melebihi_setelan_php(): void
    {
        $this->assertSame(5120, Upload::MAKS_KB);
        $this->assertSame((int) min(5120, UploadedFile::getMaxFilesize() / 1024), Upload::maxKb());

        $lolos = fn (int $kb) => Validator::make(
            ['foto' => UploadedFile::fake()->create('foto.jpg', $kb, 'image/jpeg')],
            ['foto' => 'file|max:'.Upload::maxKb()]
        )->passes();
        $this->assertTrue($lolos(Upload::maxKb()));
        $this->assertFalse($lolos(Upload::maxKb() + 1));
    }

    public function test_setelan_docker_cukup_untuk_lima_mb(): void
    {
        $ini = parse_ini_file(base_path('docker/php/uploads.ini'));
        $this->assertGreaterThan(5, (int) $ini['upload_max_filesize']);
        $this->assertGreaterThan((int) $ini['upload_max_filesize'], (int) $ini['post_max_size']);
        $this->assertStringContainsString('COPY docker/php/uploads.ini /usr/local/etc/php/conf.d/', file_get_contents(base_path('Dockerfile')));
    }
}
