# SIBIKA — Sistem Informasi Bimbingan dan Konseling
**Sekolah Rakyat Terintegrasi 3 Provinsi Sulawesi Selatan • Kementerian Sosial RI**

Arsitektur **Gratis, Rapi & Tersinkronisasi**:
- **Frontend**: Repositori GitHub + **GitHub Pages** (`index.html`, `css/`, `js/`)
- **Backend & Database + Laporan**: **1 File Google Spreadsheet** dengan **Google Apps Script** (`backend/Code.gs`)

## Struktur Proyek
```
├── index.html                  # Halaman utama (siap GitHub Pages)
├── css/
│   └── styles.css              # Styling responsif, Dark Mode & Cetak PDF resmi Kemensos RI
├── js/
│   ├── config.js               # Konfigurasi identitas sekolah, peran & koleksi DB
│   ├── utils.js                # Sanitasi XSS, ID unik, format tanggal, Excel helpers, modal & toast
│   ├── seed-data.js            # Data contoh aman (tanpa data siswa asli) & 4 standar UU
│   ├── db.js                   # Local-First (localStorage + IndexedDB) + Google Sheets Sync
│   ├── excel.js                # Template .xlsx & Importer cerdas (spasi & underscore)
│   ├── print.js                # Cetak PDF resmi (1 Kop Surat, Portrait/Landscape, TTD kanan bawah)
│   └── app.js                  # Dashboard Umum, Penguncian Peran & seluruh modul CRUD
└── backend/
    ├── Code.gs                 # Script tunggal Google Apps Script (17 tab database & laporan)
    ├── appsscript.json         # Manifest Apps Script (WITA / Asia/Makassar)
    └── README_SETUP.md         # Panduan langkah demi langkah deployment
```

## Peran & Kode Akses Default
- **Guru BK**: `SIBIKAPUTRI` (akses penuh seluruh modul + Rapor BK + Perlindungan Korban)
- **Wali Asuh**: `Asuh123`
- **Wali Kelas**: `WAKEL111`
- **Guru Mata Pelajaran**: Akses langsung tanpa kode akses (tanpa Tanggal Surat, Ringkasan Layanan, dan Absensi Bulanan)

> **Catatan Privasi**: Kode di repositori ini **tidak** memuat data pribadi peserta didik asli. File `.xlsx`, `.pdf`, dan backup `.json` telah diblokir oleh `.gitignore` agar aman saat di-push ke GitHub.

## Panduan Pemasangan Cepat
1. Baca panduan lengkap di [backend/README_SETUP.md](backend/README_SETUP.md).
2. Buat 1 file Google Spreadsheet, tempel `backend/Code.gs`, jalankan `setupSpreadsheet()`, lalu Deploy sebagai Web App.
3. Aktifkan **GitHub Pages** pada branch `main` folder `/` (root).
4. Buka halaman GitHub Pages, klik **Koneksi Spreadsheet** di footer, tempel URL Web App, lalu klik **Simpan & Tes Koneksi**.
