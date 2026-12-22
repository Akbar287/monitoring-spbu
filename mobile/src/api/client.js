import * as SecureStore from 'expo-secure-store';
const TOKEN_KEY = 'spbu.auth.token';

// Expo menyisipkan EXPO_PUBLIC_API_URL saat bundling. Tanpa konfigurasi
// lokal, perangkat dan emulator memakai backend SPBU yang sama.
const URL_ENV = (process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
export const BASE_URL = URL_ENV || 'https://spbu.cloud';
export const API_URL = `${BASE_URL}/api/v1`;

/** Error API yang membawa status HTTP dan detail validasi Laravel. */
export class ApiError extends Error {
    constructor(message, { status = 0, errors = {}, data = null } = {}) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.errors = errors;
        this.data = data;
    }

    /** Pesan validasi pertama untuk sebuah field, bila ada. */
    fieldError(field) {
        const list = this.errors?.[field];
        return Array.isArray(list) ? list[0] : list || null;
    }
}

let cachedToken = null;
let onUnauthorized = null;

/** Dipanggil AuthContext supaya 401 dari server otomatis memaksa logout. */
export function setUnauthorizedHandler(handler) {
    onUnauthorized = handler;
}

export async function getToken() {
    if (cachedToken !== null) return cachedToken;
    cachedToken = (await SecureStore.getItemAsync(TOKEN_KEY)) || '';
    return cachedToken;
}

export async function setToken(token) {
    cachedToken = token || '';
    if (token) {
        await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
        await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
}

function buildUrl(path, params) {
    const url = `${API_URL}/${String(path).replace(/^\/+/, '')}`;
    if (!params) return url;

    const query = Object.entries(params)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
        .join('&');

    return query ? `${url}?${query}` : url;
}

/**
 * Pemanggil HTTP tunggal untuk seluruh aplikasi.
 *
 * Server membalas amplop { status, message, data } (App\Support\ApiResponse),
 * kecuali error validasi Laravel yang berbentuk { message, errors } — keduanya
 * dinormalkan menjadi nilai balik `data` atau lemparan ApiError.
 */
export async function request(path, { method = 'GET', params, body, form, timeout = 20000 } = {}) {
    const token = await getToken();

    const headers = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    let payload;
    if (form) {
        payload = form; // FormData: biarkan RN menyetel Content-Type + boundary
    } else if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
        payload = JSON.stringify(body);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    let response;
    try {
        response = await fetch(buildUrl(path, params), {
            method,
            headers,
            body: payload,
            signal: controller.signal,
        });
    } catch (e) {
        clearTimeout(timer);
        const pesan = e.name === 'AbortError'
            ? 'Permintaan terlalu lama. Periksa koneksi Anda.'
            : 'Tidak dapat terhubung ke server. Periksa koneksi atau alamat server.';
        throw new ApiError(pesan, { status: 0 });
    }
    clearTimeout(timer);

    let json = null;
    try {
        json = await response.json();
    } catch {
        json = null;
    }

    if (response.status === 401) {
        await setToken('');
        onUnauthorized?.();
        throw new ApiError(json?.message || 'Sesi Anda berakhir. Silakan masuk kembali.', { status: 401 });
    }

    if (!response.ok || json?.status === false) {
        throw new ApiError(json?.message || `Terjadi kesalahan (HTTP ${response.status}).`, {
            status: response.status,
            errors: json?.errors || {},
            data: json?.data ?? null,
        });
    }

    return json?.data ?? null;
}

export const api = {
    get: (path, params) => request(path, { method: 'GET', params }),
    post: (path, body) => request(path, { method: 'POST', body }),
    put: (path, body) => request(path, { method: 'PUT', body }),
    del: (path) => request(path, { method: 'DELETE' }),
    upload: (path, form) => request(path, { method: 'POST', form, timeout: 60000 }),
};

/**
 * Diagnosa koneksi ke backend — dipakai tombol "Tes Koneksi" di layar login.
 * Mengembalikan pesan yang menunjuk penyebab konkret, bukan sekadar "gagal".
 */
export async function cekKoneksi() {
    const mulai = Date.now();

    try {
        const response = await fetch(`${API_URL}/ping`, {
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined,
        });

        const ms = Date.now() - mulai;

        if (!response.ok) {
            return {
                ok: false,
                pesan: `Server menjawab HTTP ${response.status}. Pastikan alamat menunjuk ke aplikasi Laravel yang benar.`,
            };
        }

        const json = await response.json();

        return {
            ok: true,
            pesan: `Terhubung ke "${json?.data?.app ?? 'server'}" dalam ${ms} ms.`,
        };
    } catch {
        return {
            ok: false,
            pesan: `Tidak dapat terhubung ke ${BASE_URL}. Periksa koneksi internet dan alamat server.`,
        };
    }
}
