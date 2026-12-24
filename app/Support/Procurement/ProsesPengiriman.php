<?php

namespace App\Support\Procurement;

use App\Models\FileLo;
use App\Models\Pembayaran;
use App\Models\Pengiriman;
use App\Models\RencanaPembelian;
use App\Models\StatusPurchase;
use App\Support\Peran;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

final class ProsesPengiriman
{
    public static function buat(Request $request, Pembayaran $pembayaran)
    {
        $data = $request->validate([
            'tanggal' => 'required|date_format:Y-m-d',
            'no_pol' => 'required|string|max:16',
            'supir' => 'nullable|array|max:10',
            'supir.*' => 'nullable|string|max:255',
            'no_do' => 'nullable|string|max:32',
            'catatan' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*' => 'required|distinct|uuid',
        ], [], ['supir' => 'nama supir', 'supir.*' => 'nama supir']);
        $pengiriman = DB::transaction(function () use ($data, $pembayaran, $request) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($pembayaran->ms2?->rencana_pembelian_id);
            $pembayaran = Pembayaran::lockForUpdate()->findOrFail($pembayaran->getKey());
            self::orderForPayment($pembayaran);
            $items = self::unassigned($rencana)->whereKey($data['items'])->get();
            if ($items->count() !== count($data['items'])) {
                throw ValidationException::withMessages(['items' => 'Sebagian item tidak tersedia untuk truk ini. Kembali ke antrian, lalu pilih ulang.']);
            }

            $pengiriman = $pembayaran->pengiriman()->create([
                'member_id' => $request->user()->member_id, 'tanggal' => $data['tanggal'],
                'no_do' => $data['no_do'] ?? null, 'no_pol' => $data['no_pol'], 'catatan' => $data['catatan'] ?? null,
                'is_confirmation_admin' => false, 'is_confirmation_top' => false, 'is_done' => false,
            ]);

            $supir = collect($data['supir'] ?? [])->map(fn ($nama) => trim((string) $nama))->filter()->unique(fn ($nama) => mb_strtolower($nama));
            $pengiriman->supir()->createMany($supir->map(fn ($nama) => ['nama_supir' => $nama]));

            // A File LO with an empty filename reserves a purchase item for this truck.
            foreach ($items as $item) {
                $draft = $pengiriman->file_lo()->create([
                    'produk_id' => $item->produk_id, 'jumlah' => $item->jumlah, 'satuan_jumlah' => $item->satuan_jumlah,
                    'no_lo' => '', 'no_faktur' => '', 'nama_file' => '', 'nama_dokumen' => '', 'tanggal_upload' => $data['tanggal'],
                ]);
                $draft->detail_rencana_pembelian()->attach($item->getKey());
                $item->update(['delivery' => true]);
            }
            $rencana->update(['status_purchase_id' => StatusPurchase::where('nama_status', 'Pengiriman')->firstOrFail()->getKey()]);

            return $pengiriman;
        });

        return $pengiriman;
    }

    public static function unggah(Request $request, Pengiriman $pengiriman)
    {
        $data = $request->validate([
            'file_lo_id' => 'required|uuid',
            'no_faktur' => 'required|string|max:16',
            'no_lo' => 'required|string|max:16',
            'gambar' => 'required|image|max:' . \App\Support\Upload::maxKb() . '|mimes:jpg,png,jpeg,bmp',
        ]);

        $path = null;
        try {
            $file = DB::transaction(function () use ($pengiriman, $data, &$path) {
                $pengiriman = Pengiriman::lockForUpdate()->findOrFail($pengiriman->getKey());
                self::requireLoEditor($pengiriman);
                $file = self::pendingLo($pengiriman)->findOrFail($data['file_lo_id']);
                $path = $data['gambar']->store('public/file_lo');
                if (! $path) {
                    throw ValidationException::withMessages(['gambar' => 'File LO gagal disimpan.']);
                }
                $file->update([
                    'no_lo' => $data['no_lo'], 'no_faktur' => $data['no_faktur'],
                    'nama_dokumen' => mb_substr($data['gambar']->getClientOriginalName(), 0, 128),
                    'nama_file' => basename($path), 'tanggal_upload' => today()->toDateString(),
                ]);

                return $file;
            });
        } catch (\Throwable $exception) {
            if ($path) {
                Storage::delete($path);
            }
            throw $exception;
        }

        return $file;
    }

    public static function hapusLo(Pengiriman $pengiriman, FileLo $file_lo)
    {
        $name = DB::transaction(function () use ($pengiriman, $file_lo) {
            $pengiriman = Pengiriman::lockForUpdate()->findOrFail($pengiriman->getKey());
            self::requireLoEditor($pengiriman);
            $file = $pengiriman->file_lo()->findOrFail($file_lo->getKey());
            if ($file->file_lampiran_lo()->exists()) {
                throw ValidationException::withMessages(['file_lo' => 'Hapus lampiran sebelum menghapus File LO.']);
            }
            $name = $file->nama_file;
            $file->update(['no_lo' => '', 'no_faktur' => '', 'nama_dokumen' => '', 'nama_file' => '']);

            return $name;
        });
        if ($name && $name !== 'default.png') {
            Storage::delete('public/file_lo/'.$name);
        }
    }

    public static function selesai(Pengiriman $pengiriman)
    {
        DB::transaction(function () use ($pengiriman) {
            $pengiriman = Pengiriman::lockForUpdate()->findOrFail($pengiriman->getKey());
            abort_unless($pengiriman->is_confirmation_admin && $pengiriman->is_confirmation_top
                && $pengiriman->file_lo()->exists() && ! self::pendingLo($pengiriman)->exists(), 409);
            $pengiriman->update(['is_done' => true]);
        });
    }

    public static function konfirmasi(Pengiriman $pengiriman, string $field, bool $value)
    {
        Peran::wajibKonfirmasi($field);
        DB::transaction(function () use ($pengiriman, $field, $value) {
            $pengiriman = Pengiriman::lockForUpdate()->findOrFail($pengiriman->getKey());
            abort_if($pengiriman->is_done, 409);
            abort_if($value && (! $pengiriman->file_lo()->exists() || self::pendingLo($pengiriman)->exists()), 409);
            $pengiriman->update([$field => $value]);
        });
    }

    public static function hapus(Pengiriman $pengiriman)
    {
        DB::transaction(function () use ($pengiriman) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($pengiriman->pembayaran?->ms2?->rencana_pembelian_id);
            $pengiriman = Pengiriman::lockForUpdate()->findOrFail($pengiriman->getKey());
            self::requireLoEditor($pengiriman);
            if ($pengiriman->file_lo()->where('nama_file', '<>', '')->exists()) {
                throw ValidationException::withMessages(['pengiriman' => 'Hapus File LO sebelum membatalkan pengiriman.']);
            }
            $ids = DB::table('detail_rencana_file')->whereIn('file_lo_id', $pengiriman->file_lo()->select('file_lo_id'))->pluck('detail_rencana_pembelian_id');
            $pengiriman->delete();
            $rencana->detail_rencana_pembelian()->whereKey($ids->all())->update(['delivery' => false]);
        });
    }

    public static function orderForPayment(Pembayaran $payment): RencanaPembelian
    {
        abort_unless($payment->is_confirmation_admin && $payment->is_confirmation_top && $payment->ms2?->is_done, 409);
        $rencana = RencanaPembelian::findOrFail($payment->ms2->rencana_pembelian_id);
        abort_unless(in_array($rencana->status_purchase?->nama_status, ['Pembayaran', 'Pengiriman'], true), 409);

        return $rencana;
    }

    public static function unassigned(RencanaPembelian $rencana)
    {
        return $rencana->detail_rencana_pembelian()->lanjut()->where('delivery', false)->whereDoesntHave('file_lo');
    }

    public static function pendingLo(Pengiriman $pengiriman)
    {
        return $pengiriman->file_lo()->where(fn ($q) => $q->where('nama_file', '')->orWhereNull('nama_file')->orWhere('no_lo', ''));
    }

    public static function requireLoEditor(Pengiriman $pengiriman): void
    {
        abort_unless(auth()->user()->member_id === $pengiriman->member_id
            || Peran::pengelola(), 403);
        abort_if($pengiriman->is_done || $pengiriman->is_confirmation_admin || $pengiriman->is_confirmation_top, 409);
    }
}
