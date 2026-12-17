@extends('layouts.app')

@section('content')
<div class="section-header">
    <h1>File Totalisator</h1>
    <div class="section-header-breadcrumb">
        <div class="breadcrumb-item"><a href="{{ route('home') }}">Dashboard</a></div>
        <div class="breadcrumb-item"><a href="{{ route('menu.stok') }}">Stok</a></div>
        <div class="breadcrumb-item"><a href="{{ route('totalisator.index') }}">Totalisator</a></div>
        <div class="breadcrumb-item"><a href="{{ route('totalisator.riwayat') }}">Riwayat</a></div>
        <div class="breadcrumb-item"><a href="{{ route('totalisator.riwayat_show', $standMeter->stand_meter_id) }}">Detail</a></div>
        <div class="breadcrumb-item"><a href="{{ route('totalisator.file.riwayat.index', $standMeter->stand_meter_id) }}">File</a></div>
        <div class="breadcrumb-item">Detail</div>
    </div>
</div>
<div class="section-body">
    <h2 class="section-title">Detail File Stand Meter</h2>
    <p class="section-lead">
        Detail data File Stand Meter anda.
    </p>
    <div class="row justify-content-center">
        <div class="col-md-12">
            <div class="card">
                <div class="card-header">
                    <h4>{{ __('Detail File Stand Meter') }}</h4>
                </div>
                <div class="card-body">
                    @if(session('msg')){!! session('msg') !!} @endif
                    <div class="row">
                        <div class="col-md-12">
                            <div class="row mb-3 justify-content-center">
                                <label for="file_stand_meter_id" class="col-md-4 col-form-label text-md-end">{{ __('Id File Stand Meter')
                                    }}</label>
        
                                <div class="col-md-6">
                                    <input id="file_stand_meter_id" type="text" readonly
                                        class="form-control @error('file_stand_meter_id') is-invalid @enderror" name="file_stand_meter_id"
                                        value="{{ $file->file_stand_meter_id }}" autocomplete="name"
                                        autofocus>
                                </div>
                            </div>

                            <div class="row mb-3 justify-content-center">
                                <label for="nama_file" class="col-md-4 col-form-label text-md-end">{{ __('Nama File')
                                    }}</label>
        
                                <div class="col-md-6">
                                    <input id="nama_file" type="text" readonly
                                        class="form-control @error('nama_file') is-invalid @enderror" name="nama_file"
                                        value="{{ $file->nama_file }}" autocomplete="name"
                                        autofocus>
                                </div>
                            </div>
                            
                            <div class="row mb-3 justify-content-center">
                                <label for="nama_dokumen" class="col-md-4 col-form-label text-md-end">{{ __('Nama Dokumen')
                                    }}</label>
        
                                <div class="col-md-6">
                                    <input id="nama_dokumen" type="text" readonly
                                        class="form-control @error('nama_dokumen') is-invalid @enderror" name="nama_dokumen"
                                        value="{{ $file->nama_dokumen }}" autocomplete="name"
                                        autofocus>
                                </div>
                            </div>
                            
                            <div class="row mb-3 justify-content-center">
                                <label for="tanggal_upload" class="col-md-4 col-form-label text-md-end">{{ __('Tanggal Upload')
                                    }}</label>

                                <div class="col-md-6">
                                    <input id="tanggal_upload" type="date" readonly
                                        class="form-control @error('tanggal_upload') is-invalid @enderror" name="tanggal_upload"
                                        value="{{ $file->tanggal_upload }}" autocomplete="name"
                                        autofocus>
                                </div>
                            </div>
                            
                            <div class="row mb-3 justify-content-center">
                                <label for="file_preview" class="col-md-4 col-form-label text-md-end">{{ __('File Preview')
                                    }}</label>

                                <div class="col-md-6">
                                    <img src="{{ asset('storage/file_stand_meter/'.$file->nama_file) }}" alt="{{ $file->nama_dokumen }}" class="img img-thumbnail img-temporary" style="width: 800px; height: auto"> 
                                </div>
                            </div>
                            
                            <div class="row mb-0">
                                <div class="col-md-6 offset-md-4 d-flex align-items-end">
                                    <a type="button" href="{{ route('totalisator.file.riwayat.index', $standMeter->stand_meter_id) }}" class="btn btn-primary mr-2"><i class="fas fa-arrow-left"></i> Kembali</a>
                                    <a type="button" target="_blank" href="{{ route('totalisator.file.download', [$standMeter->stand_meter_id, $file->file_stand_meter_id]) }}" class="btn btn-info mr-2"><i class="fas fa-download"></i> Unduh</a>
                                    <a type="button" href="{{ route('totalisator.file.riwayat.edit', [$standMeter->stand_meter_id, $file->file_stand_meter_id]) }}" class="btn mr-2 btn-success"><i class="fas fa-pen"></i> Ubah</a>
                                    <form action="{{ route('totalisator.file.riwayat.delete', [$standMeter->stand_meter_id, $file->file_stand_meter_id]) }}" method="POST">@csrf @method('delete')
                                        <button type="submit" data-confirm-message="File Stand Meter akan dihapus!" data-confirm-danger="true" title="Hapus Data" class="btn btn-danger"><i class="fas fa-trash"></i> Hapus</button>
                                    </form>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection
